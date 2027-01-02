'use strict';
{
const $ = id => document.getElementById(id);
const CITY = window.CITY; // CITY (city.js) is the starting city. It is joined to floor 1: S.town is true while you are inside the city itself
const CHESTS = window.CHESTS; // chest.js: the treasure chest in each boss chamber
const CAVES = window.FLOORS; // floors.js: the size of each floor and its hidden boss cave
const WAY = window.WAYSTONE;
let stones = [], stone = null, wayT = 0; // stone: the waystone closest to you
const MAPS = window.SKYMAP, MENU = window.SKYMENU; // the full map and the icons on both maps (worldmap.js)
const T = window.THREE, FX = window.IMPACT, BOAR = window.BOAR; // FX (impact.js): sword cuts, hit flashes and the glass shatter, for everyone. // BOAR (boar.js) is the sculpted boar; without it the simple one below is used
const CTRL = window.CTRL, TITLE = window.SKYTITLE; // controls.js: which key does what. title.js: the starting screen and main menu
const fail = m => TITLE.fail(m);
const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const pick = a => a[Math.random() * a.length | 0];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Game data ---------- */
let R = 425, cave = false; // R: how wide the floor is. cave: you are inside its boss cave
const F = { x: 0, z: 0 }, CAMP = { x: 0, z: 132 }, ARENA = { x: 0, z: 0 }, ARENA_R = 18, MOUTH = { x: 0, z: 0, face: 0 }, ROAD = [-140, 128]; // F: the middle of the floor. ARENA is the boss chamber deep in the cave, MOUTH the way in
const ISLES = [ // boss.entry: the level that opens the guardian's chamber. boss.lvl: the guardian's own level, which is higher on purpose
  { name: 'Fernreach', sub: 'Where every thread begins', foes: ['boar'], tint: [0xa8573c],
    ground: 0x7fb85a, high: 0xb7cf6a, path: 0xe2cd98, rock: 0x8d7a68, leaf: [0x4f9a55, 0x6fb35b, 0xe9b04c], tree: 'round', bump: 4,
    sky: [0x3f9fc4, 0xd8f0dc], fog: 0xc4e6dd, sun: 0xfff0cf, amb: 0xcfeaf0, sunI: 1.05,
    boss: { name: 'The Crimson Warlord', hp: 1500, entry: 3, lvl: 5, color: 0xa03a26, glow: 0xff8a26, top: 'warlord', moves: ['slam', 'sweep', 'slam3', 'ring'] },
    hello: 'Boars charge in a straight line, so sidestep the red lane. The boss chamber opens once you reach level 3.' },
  { name: 'Emberquay', sub: 'The kilns never went cold', foes: ['wolf'], tint: [0x4d6076],
    ground: 0xc9824c, high: 0xe5b06a, path: 0xf0d6a4, rock: 0x7d4a3c, leaf: [0xd8552f, 0xeb8a35, 0xb63f38], tree: 'round', bump: 6,
    sky: [0xe07a4e, 0xffe3b0], fog: 0xf6c795, sun: 0xffd9a0, amb: 0xffd9c0, sunI: 1.05,
    boss: { name: 'Kilnheart', hp: 3900, entry: 6, lvl: 8, color: 0x6b3a34, glow: 0xff7a2a, top: 'ox', moves: ['sweep', 'fan', 'charge', 'ring', 'slam'] },
    hello: 'Wolves are quick. When one crouches, dodge or block before it pounces.' },
  { name: 'Glasswinter', sub: 'Every breath leaves a mark', foes: ['lizard'], tint: [0xc48a3e],
    ground: 0xeaf4f7, high: 0xffffff, path: 0xb9d4de, rock: 0x7f9db5, leaf: [0x5c9aa0, 0x86bcc0, 0xc8e4e8], tree: 'pine', bump: 7,
    sky: [0x5b8fc7, 0xf6dfe6], fog: 0xdde6f0, sun: 0xffeae4, amb: 0xc6dcf5, sunI: 0.85,
    boss: { name: 'Rimehorn', hp: 7600, entry: 10, lvl: 12, color: 0x9dbbd2, glow: 0x5fe0ff, top: 'horns', moves: ['charge', 'ring', 'rain', 'sweep'] },
    hello: 'Those lizards hide behind shields. Finish your combo or use a skill to get through.' },
  { name: 'The Last Loom', sub: 'Only one thread left to cut', foes: ['bones'], tint: [0x8a3f5c],
    ground: 0x3f6f78, high: 0x5e9a94, path: 0xd8b7a8, rock: 0x3a4460, leaf: [0xe46a8e, 0xf0a0a8, 0x6fd0c0], tree: 'round', bump: 5,
    sky: [0x1f2f5c, 0xe08a93], fog: 0x7f6f8f, sun: 0xffc3b0, amb: 0x9fb4e8, sunI: 0.95,
    boss: { name: 'The Unraveller', hp: 14000, entry: 14, lvl: 16, color: 0x35305c, glow: 0xff5f8a, top: 'crown', moves: ['fan', 'rain', 'ring', 'charge', 'sweep', 'slam3'] },
    hello: 'The Bonewardens pull themselves back together, so finish them with a heavy blow or a skill. This is the last knot before the way out.' },
];
const FOES = { // hp and damage are multiplied per isle. New enemies get sword cuts and the glass shatter by themselves (see damage and tickFoes)
  knight: { name: 'Kobold Soldier', hp: 120, dmg: 11, spd: 3.65, reach: 1.77, rad: .61, wind: .52, rest: [1,.55], poise: 60, tall: 2.29 },
  boar: { name: 'Tuskback', hp: 120, dmg: 11, spd: 4.6, reach: 6, rad: 1, wind: .55, rest: [.8, .4], poise: 60, tall: 2.25 },
  wolf: { name: 'Greymane', hp: 36, dmg: 9, spd: 5, reach: 3.6, rad: .8, wind: .6, poise: 42, tall: 2 },
  lizard: { name: 'Scaleguard', hp: 54, dmg: 9, spd: 3.1, reach: 2.6, rad: .7, wind: .7, poise: 62, tall: 2.6, shield: true },
  bones: { name: 'Bonewarden', hp: 46, dmg: 11, spd: 3.4, reach: 2.9, rad: .65, wind: .7, poise: 48, tall: 2.6, rise: true },
  cap: { name: 'Snapcap', hp: 38, dmg: 9, spd: 3.6, reach: 2.4, rad: .7, wind: .75, poise: 45 },
  crab: { name: 'Kettle Crab', hp: 52, dmg: 11, spd: 3, reach: 2.7, rad: .9, wind: .85, poise: 60 },
  wisp: { name: 'Sparkmoth', hp: 34, dmg: 9, spd: 3.3, reach: 11, rad: .6, wind: .8, poise: 35, ranged: true },
  golem: { name: 'Cairn Walker', hp: 74, dmg: 14, spd: 2.2, reach: 3.4, rad: 1.1, wind: 1, poise: 95 },
};
const SCALE = [1.15, 2.6, 4.6, 7], HURT = [1.1, 1.9, 2.9, 4];
// Additional mob scaling only. Keep XP, duels and bosses on their original curves.
const mobStats = (foe,i) => ({
  hp: Math.round(foe.hp * SCALE[i] * (1 + .10*i)),
  dmg: foe.dmg * HURT[i] * (1 + .05*i)
});
// Enemy levels. Ordinary enemies are MOBLVL on floors 1 to 4 (a guardian's own level is boss.lvl). An ordinary enemy's hit on you grows by base, plus step for each level
// it has. gap is added for every level an enemy or guardian is above yours, up to most. Companions, duels and the city guards are left out.
const MOBLVL = [2, 5, 8, 12], BITE = { base: .2, step: .06, gap: .06, most: .6 };
const SPREAD = { field: 26, den: 9, fight: 1.5 }; // metres between the homes of two enemies outside, and in a cave; and the room they leave each other while they chase you
const PAY = [3, 6, 10, 15]; // coins for one ordinary enemy on each floor, give or take 30%. Lower means more fights for everything in the shops
const EXP = { foe: 4.6, boss: 55 }; // experience for one enemy and for a guardian, multiplied by SCALE. Lower means a longer climb
// Stamina. base at level 1, plus lvl for each level after it. Every sword swing takes its cost, and so do dodges and skills (a skill's cost is in ARTS).
// It fills at fill (plus grow for each level) a second, once you have gone wait seconds without spending any. Run out and nothing comes back for dry seconds.
const STAM = { base: 40, lvl: 10, fill: 18, grow: 4, wait: .45, dry: 1, dodge: 8, cost: { s1: 6, s2: 6, s3: 9 } };
// The skill tree has one tab for each of TREES: the character first, then one for every weapon. You start with nothing: each level gives one point, some chests hold
// one more (see chestPoints), and a point buys one rank of anything on any tab.
// To add a weapon: give it a row in TREES, then add its skills to the END of ARTS with tree set to that row's id (saves know a skill by its number), with ICONS and MOVES.
const TREES = [
  { id: 'char', name: 'Character', icon: '<circle class="f" cx="12" cy="7" r="4"/><path class="f" d="M4 21v-2.500a8 6.500 0 0 1 16 0V21Z"/>' },
  { id: 'sword', name: 'Sword', icon: '<path d="M20 4 9.500 14.500M20 4l-1.500 4.500-7 7M20 4l-4.500 1.500-7 7M7 12l5 5M8.500 15.500 4 20"/>' },
];
// Character skills: always on, whatever weapon is held. step: what each rank adds, on top of what levels and gear give. Numbers under 1 are shares.
const TRAIT_RANKS = 5, TRAITS = [
  { id: 'hp', name: 'Health', step: 25, after: [], at: [0, 0], stat: 'Maximum health', info: 'Raises your maximum health. Companions in your party get it too.', icon: '<path class="f" d="M12 20.500C5 15.500 3 12.300 3 8.900A4.800 4.800 0 0 1 12 6.600a4.800 4.800 0 0 1 9 2.300c0 3.400-2 6.600-9 11.600Z"/>' },
  { id: 'atk', name: 'Attack', step: 3, after: [], at: [1, 0], stat: 'Attack', info: 'Every hit deals more damage, with any weapon and any skill.', icon: '<path class="f" d="M12 2l2.500 3v9.500h-5V5Z"/><path d="M6.500 15h11M12 15v6M10 21.500h4"/>' },
  { id: 'en', name: 'Stamina', step: 12, after: [], at: [2, 0], stat: 'Maximum stamina', info: 'Raises your maximum stamina, so you can attack, dodge and sprint for longer.', icon: '<path class="f" d="M13.500 2 5 13.500h5.500L9.500 22 19 9.500h-6Z"/>' },
  { id: 'def', name: 'Defense', step: .02, after: [0], at: [0, 1], stat: 'Protection', info: 'Takes a share off every hit you take, on top of your armor.', icon: '<path d="M12 2.500 20 5.500v6c0 5-3.300 8.300-8 10-4.700-1.700-8-5-8-10v-6Z"/><path class="f" d="M12 6v12c-3-1.400-5-3.600-5-6.800V7.800Z"/>' },
  { id: 'crit', name: 'Critical', step: .03, after: [1], at: [1, 1], stat: 'Critical hits', info: 'A better chance that a hit is critical and deals 1.6 times the damage.', icon: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle class="f" cx="12" cy="12" r="1.800"/>' },
  { id: 'rest', name: 'Recovery', step: .1, after: [2], at: [2, 1], stat: 'Stamina per second', info: 'Your stamina comes back faster.', icon: '<path d="M19.500 12a7.500 7.500 0 1 1-2.400-5.500M17.500 2.500v4.300h-4.300"/><path class="f" d="M12.800 7.500 9 12.800h2.500l-.4 3.700 4-5.300h-2.500Z"/>' },
];
// Weapon skills. after: the skills that must be learned first. at: column and row in the tree, three columns wide.
const ARTS = [
  { tree: 'sword', name: 'Crescent Reel', cost: 22, cd: 4, after: [], at: [1, 0], info: 'A wide, heavy slash that hits everything in front of you.' },
  { tree: 'sword', name: 'Needle Dash', cost: 26, cd: 6, after: [0], at: [0, 1], info: 'Dash straight through enemies, cutting each one. Nothing can hurt you on the way.' },
  { tree: 'sword', name: 'Whirling Hem', cost: 36, cd: 9, after: [0], at: [1, 1], info: 'Spin with your blade out and hit everything around you four times.' },
  { tree: 'sword', name: 'Skyfall Stitch', cost: 48, cd: 14, after: [1, 2], at: [.5, 2], info: 'Leap up and crash down for the biggest single hit you have.' },
  { tree: 'sword', name: 'Link Strike', cost: 0, cd: 0, after: [0], at: [2, 1], info: 'Attack together with your companions and recover health. Needs a companion and a full link gauge.' },
];
const RANKS = 3; // each rank after the first adds 20% damage and takes 10% off the cooldown
// a/b: arm pitch, arm yaw, body twist, blade tilt at the start and end of the swing
const MOVES = {
  s1: { dur: .47, hits: [[.17, 2.9, 2.4, 1.17]], lunge: 3.5, a: [-1.7, -1.5, -.7, 0], b: [-1.35, 1.4, .6, 0], next: 's2' },
  s2: { dur: .47, hits: [[.17, 2.9, 2.4, 1.29]], lunge: 3.5, a: [-1.3, 1.5, .7, 0], b: [-1.8, -1.5, -.6, 0], next: 's3' },
  s3: { dur: .66, hits: [[.27, 3.3, 1.8, 2.1]], lunge: 5, a: [-3.3, -.1, -.2, .4], b: [-.6, .1, .3, 0], next: 's1', heavy: 1 },
  art0: { dur: .62, hits: [[.22, 4.8, 3.6, 2.4]], lunge: 3, a: [-1.6, -1.9, -1.2, 0], b: [-1.5, 1.9, 1.2, 0], heavy: 1, wave: 4.8 },
  art1: { dur: .5, hits: [], lunge: 24, dash: 2.6, safe: 1, a: [-1.4, -.4, -.5, 0], b: [-1.57, 0, .1, 0], heavy: 1 },
  art2: { dur: 1.05, hits: [[.15, 3.8, 7, 1.1], [.38, 3.8, 7, 1.1], [.61, 3.8, 7, 1.1], [.86, 4.4, 7, 1.7]], lunge: 2.5, spin: 3, a: [-1.5, 1.2, 0, 0], b: [-1.5, 1.2, 0, 0], heavy: 1 },
  art3: { dur: 1.05, hits: [[.74, 6, 7, 5]], lunge: 6, leap: 4.2, safe: 1, a: [-3.2, 0, 0, .3], b: [-.7, 0, .1, 0], heavy: 1, wave: 6 },
  link: { dur: 1.15, hits: [[.3, 7, 7, 2.2], [.6, 7, 7, 2.2], [.92, 8, 7, 5]], lunge: 1, spin: 2, safe: 1, a: [-1.6, -1.6, -1, 0], b: [-1.6, 1.6, 1, 0], heavy: 1, wave: 8 },
};
// Heavy attack: keep the slash button down. start: held this long it is no longer a click. full: seconds of charging for the hardest blow.
// base: stamina to begin charging, drain: stamina a second while you hold. lo, hi: damage of the blow, from no charge to full
const HEAVY = { start: .22, full: 1.2, base: 8, drain: 16, lo: 2.4, hi: 4.8 };
MOVES.heavy = { dur: .66, hits: [[.27, 3.5, 2, HEAVY.lo]], lunge: 5, a: MOVES.s3.a, b: MOVES.s3.b, heavy: 1 };
// Sprinting: hold the sprint key while you move. mult: how much faster you run. drain: stamina a second
const SPRINT = { mult: 1.5, drain: 9 };
const KL = k => CTRL.label(k); // the name of the key that does this now. Codes are the original keys, see controls.js
const keysHTML = () => [[['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(KL).join(' '), 'move'], ['Mouse', 'look'], ['Left click', 'slash, hold for a heavy attack'], ['Right click or ' + KL('KeyF'), 'hold to block'], [KL('Space'), 'jump'], [KL('KeyG'), 'dodge'], [KL('ShiftLeft'), 'hold to sprint'], [HOTBAR.KEYS.map(KL).join(' '), 'hotbar: skills, potions and food'], [KL('KeyK'), 'skill tree'], [KL('KeyC'), 'character'], [KL('KeyI'), 'bag'], [KL('Tab'), 'lock target'], [KL('KeyE'), 'interact'], [KL('KeyV'), 'fight view or walking view'], [KL('KeyZ'), 'sit down or stand up'], [KL('KeyX'), 'put away or draw sword'], [KL('KeyM'), 'full map'], [KL('KeyN'), 'sound'], ['Esc', 'pause']].map(k => `<span><b>${k[0]}</b> ${k[1]}</span>`).join('');

/* ---------- Save ---------- */
const SOLO = 'skyloom-save-1', CREW = 'skyloom-save-friends'; let slot = SOLO; // two characters: one for playing alone, one for playing with friends. slot: whose save is in use now
const newSave = last => ({ tutorials: {}, isle: 0, open: 0, lvl: 1, xp: 0, coin: 0, sup: { tonic: 3 }, /* what you carry, see supplies.js */ kills: [0, 0, 0, 0], won: false, party: [], beat: [], skills: ARTS.map(() => 0), traits: TRAITS.map(() => 0), /* ranks of ARTS and of TRAITS */ bar: HOTBAR.empty(), town: !!CITY, gear: null, way: [], found: [], chests: [], hops: [], wins: [0, 0, 0, 0], hard: [0, 0, 0, 0], /* guardians beaten in their second, harder fight, which is the last */ souls: {}, /* hops: jump courses whose chest you have opened */ den: [], pals: [], spots: [], last }); // souls: what people remember about you, see souls.js. // den: the direction of each floor's boss cave, pals: the one companion on each floor, spots: where they wait. All three are drawn anew for every new game. last: where they were in the game before. found: floors whose boss cave you have found. // way: the waystones you have unlocked, 'town' or an isle's number
let S = newSave(), hasSave = false;
const store = () => { hasSave = true; try { localStorage.setItem(slot, JSON.stringify(window.MATES && MATES.guest ? Object.assign({}, S, MATES.home) : S)); /* a guest keeps the layout of their own world */ } catch (e) {} };
const load = d => {
  let s = d && d.save;
  if (!s) try { s = JSON.parse(localStorage.getItem(slot)); } catch (e) {}
  if (s && Array.isArray(s.kills) && ISLES[s.isle]) { S = Object.assign(newSave(), s);
    if (!s.tutorials) {
      // Import the old browser-wide flags only for pre-existing saves.
      try { S.tutorials = JSON.parse(localStorage.getItem('skyloom-tutorial')) || {}; } catch {}
    }
    if (typeof S.tutorials !== 'object' || Array.isArray(S.tutorials)) S.tutorials = {};
    S.sup = SUPPLIES.clean(s); delete S.tonic; ['party', 'beat'].forEach(k => { S[k] = (Array.isArray(S[k]) ? S[k] : []).filter((q, i, l) => byId(q) && l.indexOf(q) === i); }); S.party = S.party.slice(0, PARTY_MAX - 1); const k = Array.isArray(S.skills) ? S.skills : []; S.skills = ARTS.map((a, i) => clamp(Math.floor(+k[i]) || 0, 0, RANKS)); const tr = Array.isArray(S.traits) ? S.traits : []; S.traits = TRAITS.map((a, i) => clamp(Math.floor(+tr[i]) || 0, 0, TRAIT_RANKS)); if (points() < 0 || S.skills.some((r, i) => r && !opened(i)) || S.traits.some((r, i) => r && !rooted(i))) { S.skills = ARTS.map(() => 0); S.traits = TRAITS.map(() => 0); } S.bar = HOTBAR.clean(s.bar, S.skills); S.way = (Array.isArray(S.way) ? S.way : []).filter((q, i, l) => (q === 'town' || ISLES[q] || ISLES[q - 10]) && l.indexOf(q) === i); S.found = [0, 1, 2, 3].map(i => !!(Array.isArray(S.found) && S.found[i]) || S.open > i); ['den', 'pals', 'spots', 'hops'].forEach(k => { if (!Array.isArray(S[k])) S[k] = []; }); if (!Array.isArray(s.den)) S.den = CAVES.HOME.slice(); // a game from before caves moved around keeps them where they were
    if (S.isle) S.town = false; if (CHESTS) CHESTS.load(S); hasSave = true; }
};
// The character for playing with friends. crew: made or read before it is needed, because a new room asks for the layout of its world first.
let crew = null; const asCrew = f => { if (slot === CREW) return f(); const was = [S, hasSave]; slot = CREW; if (crew) [S, hasSave] = crew; else { S = newSave({ den: was[0].den, spots: was[0].spots }); hasSave = false; load(); } try { return f(); } finally { crew = [S, hasSave]; [S, hasSave] = was; slot = SOLO; } };
const toCrew = () => { if (slot === CREW) return false; if (state !== 'title') store(); asCrew(() => {}); slot = CREW; [S, hasSave] = crew; crew = null; SUPPLIES.reset(); P.cds = P.cds.map(() => 0); P.link = 0; if (state !== 'title') drawArts(); return true; }; // drawArts: the hotbar on screen was still the other character's
const crewInfo = () => { if (slot === CREW) return { lvl: S.lvl, on: true }; try { const s = JSON.parse(localStorage.getItem(CREW)); return s && Array.isArray(s.kills) ? { lvl: s.lvl || 1, xp: (s.xp || 0) / needAt(s.lvl || 1) } : null; } catch (e) { return null; } }, crewWipe = () => { if (slot === CREW) return; crew = null; try { localStorage.removeItem(CREW); } catch (e) {} if (state === 'title') TITLE.cards(); };
// Points are worked out from your level and the chests you have opened, so older saves get theirs too.
// On every floor two chests hold a point: the guardian's, the first time, and the one at the end of the jump course WILDS.POINT.
const chestPoints = () => [0, 1, 2, 3].reduce((n, i) => n + (S.wins && S.wins[i] > 0 || S.bossChestPoints?.includes(i) || Array.isArray(S.chests) && S.chests.includes(i) ? 1 : 0) + (Array.isArray(S.hops) && S.hops.includes(i + '-' + WILDS.POINT) ? 1 : 0), 0);
const points = () => S.lvl - 1 + chestPoints() + (S.cacheRanks||0) - S.skills.concat(S.traits).reduce((a, b) => a + b, 0), rooted = i => TRAITS[i].after.every(k => S.traits[k]), canGrow = i => points() > 0 && S.traits[i] < TRAIT_RANKS && rooted(i), up = id => { const i = TRAITS.findIndex(t => t.id === id); return S.traits[i] * TRAITS[i].step; };
const spendable = () => ARTS.some((a, i) => canLearn(i)) || TRAITS.some((t, i) => canGrow(i)), opened = i => ARTS[i].after.every(k => S.skills[k]), canLearn = i => points() > 0 && S.skills[i] < RANKS && opened(i);
const power = r => 1 + .2 * (r - 1), cdOf = (i, r = S.skills[i]) => ARTS[i].cd * (1 - .1 * Math.max(0, r - 1)), linkHeal = r => .06 + .04 * r;
const joined = () => !!CITY && S.isle === 0, inTown = () => joined() && !!S.town && !cave, indoors = () => !!window.INDOORS && INDOORS.on, outside = () => joined() && !cave && !indoors(), // joined: the city and floor 1 are one place
  found = () => !!(S.found && S.found[S.isle]) || S.open > S.isle, gear = () => CITY ? CITY.gearStats(S) : { atk: 0, def: 0, hp: 0, en: 0 };
const maxHp = () => 100 + 18 * (S.lvl - 1) + gear().hp + up('hp'), atk = () => (12 + 3 * (S.lvl - 1) + 6 * honingRank() + gear().atk + up('atk')) * (restedLeft() > 0 ? 1.05 : 1), critical = () => .12 + up('crit'), guarded = d => 1 - (1 - d) * (1 - up('def')), needAt = l => 30 + l * 32, need = () => needAt(S.lvl);
const maxEn = () => STAM.base + STAM.lvl * (S.lvl - 1) + up('en'), enRate = () => (STAM.fill + STAM.grow * (S.lvl - 1)) * (1 + gear().en) * (1 + up('rest'));
const restedLeft = () => Math.max(0, Math.min(900000, (+S.restedUntil || 0) - Date.now()));
let restedIcon;
function restedHUD() {
  if (!restedIcon) {
    restedIcon = document.createElement('div');
    restedIcon.setAttribute('role','img');
    restedIcon.innerHTML = '<canvas width="96" height="96"></canvas>';
    restedIcon.style.cssText = 'position:fixed;bottom:22px;left:22px;width:44px;height:44px;border-radius:50%;background:#16482de6;z-index:8';
    restedIcon.firstChild.style.cssText='width:44px;height:44px';
    document.body.append(restedIcon);
  }
  const remaining = restedLeft();
  restedIcon.hidden = !remaining || state === 'title' || state === 'dead';
  if (restedIcon.hidden) return;
  const seconds = Math.ceil(remaining/1000), text = 'Well Rested · +5% XP · +5% attack · ' + Math.floor(seconds/60) + 'm ' + seconds%60 + 's';
  restedIcon.title = text;restedIcon.setAttribute('aria-label',text);
  const c = restedIcon.firstChild.getContext('2d');
  c.clearRect(0,0,96,96);c.strokeStyle='#a8f4b3';c.fillStyle='#a8f4b3';c.lineWidth=4;c.lineCap='round';
  c.beginPath();c.moveTo(25,64);c.lineTo(25,36);c.moveTo(25,52);c.lineTo(71,52);c.lineTo(71,64);c.stroke();
  c.fillRect(33,40,10,9);c.fillRect(46,42,25,8);
  const angle=-Math.PI/2+Math.PI*2*(1-remaining/900000);
  c.beginPath();c.arc(48,48,40,angle,Math.PI*1.5);c.stroke();
  const x=48+40*Math.cos(angle),y=48+40*Math.sin(angle);
  c.beginPath();c.moveTo(x,y);c.lineTo(x-8*Math.sin(angle)-4*Math.cos(angle),y+8*Math.cos(angle)-4*Math.sin(angle));c.lineTo(x-8*Math.sin(angle)+4*Math.cos(angle),y+8*Math.cos(angle)+4*Math.sin(angle));c.closePath();c.fill();
}
const honingRank = () => {
  if (!CITY) return 0;
  const g = CITY.gearOf(S);
  return g.honing[g.wi] || 0;
};

/* ---------- Voices: spoken lines and guardian cries, see voice.js ---------- */
const VX = window.SKYVOX || { load() {}, init() {}, say() {}, cry() {}, hush() {}, quiet() {}, on: false };
let panelVoice = false; const tell = (who, t) => { VX.say(who, t); panelVoice = true; }; // a line spoken while a panel is open stops when the panel closes
const cry = (e, kind) => e.folk ? 0 : e.boss && e.B.top === 'ox' ? 0 : VX.cry(e.boss ? 'boss-' + e.B.top : 'mob-' + (e.k === 'knight' ? 'bones' : e.k), kind, e.boss ? 1 : clamp(1.15 - dist(e, P) / 24, 0, 1)); // regular enemies fade with distance; the ox has his own player in minotaur-voice.js

/* ---------- Sound (all synthesised) ---------- */
const MUSIC = window.SKYMUSIC, SOUND = window.SKYSOUND, OPEN = window.SKYOPEN || {}; // music.js: the recorded themes. sound.js: volumes
SOUND.onChange(s => { VX.on = s.voice.on; if (MUSIC && MUSIC.on !== s.music.on) MUSIC.toggle(); });
let AC = null, bus = {}, noteT = 0;
const initAudio = () => {
  if (AC) { AC.resume && AC.resume(); return; }
  try {
    AC = OPEN.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); // opening.js already made one for the loading screen
    bus = OPEN.bus || SOUND.init(AC); VX.init(AC, bus.voice, bus.fx); if (MUSIC) MUSIC.init(AC, bus.music);
  } catch (e) { AC = null; }
};
const tone = (f, d = .2, type = 'sine', v = .2, to = f, at = 0, out = bus.fx) => {
  if (!AC) return;
  const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02);
};
let noiseBuf;
const noise = (d, f, v, q = 1) => {
  if (!AC) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const a = noiseBuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime, s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f * .4, t + d); b.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(b); b.connect(g); g.connect(bus.fx); s.start(t, Math.random() * .5, d + .02);
};
let hitAt = -1, hitTake = 0; const HIT_STYLE = 3; // several enemies struck by one swing make one sound
const sfx = {
  swing: k => { if (k === 'heavy' || k === 's3') { noise(.26, 1500, .34, .8); noise(.16, 3600, .10, 2); } else noise(.17, 2600, .24, .9); if (/^(art|link)/.test(k || '')) { noise(.32, 1900, .26, .7); tone(620, .34, 'sine', .07, 1500); tone(930, .30, 'triangle', .04, 2200); } }, // skills ring as the blade lights up
  hit: (big, last) => { if (!AC || AC.currentTime - hitAt < .03) return; hitAt = AC.currentTime; SOUND.play('hit' + HIT_STYLE + (hitTake++ % 3), 1); }, // played as recorded
  heavy: () => { noise(.3, 380, .8); tone(110, .3, 'triangle', .5, 38); }, step: () => noise(.05, 420, .05), hurt: () => tone(240, .22, 'sawtooth', .13, 80),
  raise: () => noise(.07, 3400, .10), block: () => { noise(.08, 2300, .4); tone(660, .13, 'triangle', .2, 330); }, shatter: () => { noise(.4, 3200, .6); noise(.3, 420, .7); tone(900, .5, 'sawtooth', .12, 70); },
  clash: () => { SOUND.play('clash', .95, rand(1.06, .95)); },
  parry: () => { tone(1180, .4, 'triangle', .28); tone(1770, .5, 'sine', .2); }, dodge: () => noise(.2, 800, .2),
  coin: () => { tone(880, .09, 'triangle', .1); tone(1320, .15, 'triangle', .1, 1320, .07); },
  level: () => [392, 494, 587, 784].forEach((f, i) => tone(f, .4, 'triangle', .18, f, i * .1)), no: () => tone(170, .12, 'square', .06),
};
const bell = (v, n) => { for (let i = 0; i < n; i++) [[220, .5, 3.2], [440, .28, 2.4], [523, .16, 1.8], [659, .12, 1.3], [880, .07, .9]].forEach(([f, a, d]) => tone(f, d, 'sine', a * v * .4, f, i * 1.5)); };
// Each place has its own theme. A guardian fight, or a theme that could not load, falls back to a pluck over a drone.
const themeHere = () => fightOn() ? null : inTown() ? CITY.night > (MUSIC.key === 'town-night' ? .4 : .6) ? 'town-night' : 'town' : 'isle' + S.isle;
const music = dt => {
  if (state === 'title') return; // the menu theme is playing
  if (MUSIC && MUSIC.want(themeHere())) return;
  if (!AC || (noteT -= dt) > 0) return;
  const fight = fightOn(), root = [196, 174.6, 220, 164.8][S.isle], sc = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
  tone(root * pick(sc) * (Math.random() < .3 ? 2 : 1), fight ? .5 : 1.8, 'triangle', .05, undefined, 0, bus.music);
  if (Math.random() < .3 || fight) tone(root / 2, fight ? .25 : 3, 'sine', .08, undefined, 0, bus.music);
  noteT = fight ? .21 : pick([.45, .9, .9, 1.35]);
};

/* ---------- Three setup ---------- */
let ren, scene, cam, sun, hemi, sky, world, time = 0;
const windU = { value: 0 }, geoC = {}, V = () => new T.Vector3();
const G = (k, f) => geoC[k] || ((geoC[k] = f()).userData.keep = true, geoC[k]);
const M = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o));
const ball = () => G('ball', () => new T.IcosahedronGeometry(1, 5)), rockG = () => G('rock', () => new T.IcosahedronGeometry(1, 0));
const box = () => G('box', () => new T.BoxGeometry(1, 1, 1)), cone = () => G('cone', () => new T.ConeGeometry(1, 1, 14)), cyl = () => G('cyl', () => new T.CylinderGeometry(1, 1, 1, 20));
/* ---------- Surfaces: painted noise textures, projected onto any shape in world scale ---------- */
const KIND = { hide: 0, fur: 1, cloth: 2, scale: 3, grass: 0, dirt: 1, rock: 2, bark: 3 };
const TX = name => TX[name] || (TX[name] = (() => { // four greyscale textures packed into one RGBA image
  const N = 256, data = new Uint8Array(N * N * 4), rnd = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); }, md = (a, n) => ((a % n) + n) % n;
  const ns = (u, v, cx, cy, s) => { const x = u * cx, y = v * cy, i = Math.floor(x), j = Math.floor(y), a = smooth(x - i), b = smooth(y - j), h = (p, q) => rnd(md(p, cx), md(q, cy), s); return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), b); };
  const fb = (u, v, c, o, s) => { let t = 0, w = .5, n = 0; for (let k = 0; k < o; k++) { t += ns(u, v, c << k, c << k, s + k) * w; n += w; w *= .5; } return t / n; };
  const cell = (u, v, c, s, jit) => { const x = u * c, y = v * c, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const X = md(i + p, c), Y = md(j + q, c), d = Math.hypot(i + p + .5 + (rnd(X, Y, s) - .5) * jit + (md(j + q, 2) ? .25 : -.25) - x, j + q + .5 + (rnd(X, Y, s + 9) - .5) * jit - y); if (d < a) { b = a; a = d; id = rnd(X, Y, s + 5); } else if (d < b) b = d; } return [a, b, id]; };
  const F = name === 'char' ? [
    (u, v) => { const c = cell(u, v, 22, 3, .9); return .5 + (fb(u, v, 6, 4, 1) - .5) * .9 + (fb(u, v, 64, 2, 7) - .5) * .35 - (c[1] - c[0] < .1 ? .13 : 0); },
    (u, v) => { const w = u + (fb(u, v, 4, 2, 2) - .5) * .05; return .5 + (ns(w, v, 88, 7, 1) - .5) * .7 + (ns(w, v, 180, 15, 4) - .5) * .45 + (fb(u, v, 5, 3, 6) - .5) * .45; },
    (u, v) => { const x = u * 48, y = v * 48, o = (Math.floor(x) + Math.floor(y)) % 2, t = Math.sin(Math.PI * (o ? x % 1 : y % 1)); return .32 + t * .34 + (fb(u, v, 5, 4, 3) - .5) * .5; },
    (u, v) => { const c = cell(u, v, 18, 2, .3); return .84 - c[0] * .8 - (c[1] - c[0] < .12 ? .22 : 0) + (c[2] - .5) * .16 + (fb(u, v, 5, 3, 8) - .5) * .25; },
  ] : [
    (u, v) => .5 + (fb(u, v, 12, 4, 2) - .5) * .9 + (ns(u, v, 64, 64, 1) - .5) * .35 + (ns(u, v, 128, 128, 5) - .5) * .35,
    (u, v) => { const c = cell(u, v, 20, 4, .9), p = c[2] > .6 ? Math.max(0, .55 - c[0]) * .9 - (c[0] > .4 && c[0] < .52 ? .12 : 0) : 0; return .46 + p + (fb(u, v, 7, 5, 3) - .5) * .7; },
    (u, v) => { const r = fb(u, v, 5, 5, 6), k = Math.abs(fb(u, v, 4, 4, 12) - .5); return .54 + (r - .5) * 1.3 - (k < .022 ? .34 * (1 - k / .022) : 0); },
    (u, v) => { const w = u + (fb(u, v, 4, 3, 4) - .5) * .07, r = Math.abs(ns(w, v, 20, 3, 2) * 2 - 1); return .22 + Math.min(1, r * 1.7) * .5 + (fb(u, v, 26, 2, 7) - .5) * .4; },
  ];
  for (let k = 0; k < 4; k++) { const a = new Float32Array(N * N); let m = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) m += a[j * N + i] = F[k](i / N, j / N); m = .5 - m / (N * N); for (let i = 0; i < N * N; i++) data[i * 4 + k] = clamp(a[i] + m, 0, 1) * 255; }
  const t = new T.DataTexture(data, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})());
// Adds colour grain, relief, a soft sheen and a light rim to a Lambert material. k is a surface name, or 'attr' to read it per vertex.
const detail = (mat, { map = 'char', k = 'hide', sc = 3, st = .8, bp = .012, gl = [18, .1], rim = .2, fill = .08, up = false, lf = false, toon = false }) => {
  mat.defines = Object.assign({}, mat.defines, k === 'attr' && { DK: '' }, up && { UPR: '' }, lf && { LFQ: '' }, toon && { TOON: '' }, toon === 2 && { TOON2: '' }); mat.userData.d = 1;
  mat.onBeforeCompile = sh => {
    const w = [0, 0, 0, 0]; if (k !== 'attr') w[KIND[k]] = 1;
    Object.assign(sh.uniforms, { uD: { value: TX(map) }, uK: { value: new T.Vector4(...w) }, uP: { value: new T.Vector4(sc, st, bp, rim) }, uG: { value: new T.Vector3(...gl, fill) } });
    sh.vertexShader = 'varying vec3 vDp; varying vec3 vDn;\n#ifdef DK\nattribute vec4 dk; varying vec4 vDk;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ds = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)), dof = vec3(0.);
      #ifdef USE_INSTANCING
        ds *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); dof = instanceMatrix[3].xyz;
      #endif
      vDp = position * ds + dof; vDn = normal / ds;
      #ifdef DK
        vDk = dk;
      #endif`);
    sh.fragmentShader = `uniform sampler2D uD; uniform vec4 uK, uP; uniform vec3 uG; varying vec3 vDp; varying vec3 vDn;
      #ifdef DK
        varying vec4 vDk;
      #endif
      vec3 dw; vec4 dkw;
      vec4 tri(vec3 q, vec3 w) {
        #ifdef UPR
          return texture2D(uD, q.zy) * w.x + texture2D(uD, q.xz) * w.y + texture2D(uD, q.xy) * w.z;
        #else
          return texture2D(uD, q.yz) * w.x + texture2D(uD, q.xz) * w.y + texture2D(uD, q.xy) * w.z;
        #endif
      }
      float relief(vec3 q) {
        vec4 d = tri(q * uP.x, dw);
        #ifdef LFQ
          d = mix(d, tri(q * uP.x * .21 + .37, dw), .45);
        #endif
        return dot(d, dkw) + .5 * max(0., 1. - dot(dkw, vec4(1.)));
      }
      ` + sh.fragmentShader.replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );', `float dotNL = saturate(dot(geometry.normal, directLight.direction));
      #ifdef TOON
        #ifdef TOON2
          dotNL = .12 * dotNL + .60 * smoothstep(-.10, .55, dot(geometry.normal, directLight.direction)); // sculpted people: a soft roll into shade
        #else
        dotNL = .1 * dotNL + .62 * smoothstep(.0, .07, dot(geometry.normal, directLight.direction)); // two clean tones
        #endif
      #endif`)).replace('#include <color_fragment>', `#include <color_fragment>
      dw = pow(abs(normalize(vDn)), vec3(4.)); dw /= dw.x + dw.y + dw.z;
      #ifdef DK
        dkw = vDk;
      #else
        dkw = uK;
      #endif
      float dv = relief(vDp);
      diffuseColor.rgb *= mix(1., .3 + 1.4 * dv, uP.y);`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uP.z > 0.) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * (float(gl_FrontFacing) * 2. - 1.);
        
        #ifdef ECO
          vec2 dh = vec2(dFdx(dv), dFdy(dv)); // forest ground, stone and bark: a third of the texture reads
        #else
          vec2 dh = vec2(relief(vDp + dFdx(vDp)) - dv, relief(vDp + dFdy(vDp)) - dv);
        #endif
        dh *= uP.z / (1. + length(vViewPosition) * .06); vec3 gr = sign(det) * (dh.x * r1 + dh.y * r2); normal = normalize(abs(det) * normal - gr); }`).replace('#include <output_fragment>', `vec3 vv = normalize(vViewPosition);
      #if NUM_DIR_LIGHTS > 0
        outgoingLight += directionalLights[0].color * pow(max(dot(normal, normalize(vv + directionalLights[0].direction)), 0.), uG.x) * uG.y * (.4 + dv);
      #endif
      outgoingLight += diffuseColor.rgb * uG.z * max(dot(normal, vv), 0.);
      outgoingLight += uP.w * pow(1. - max(dot(normal, vv), 0.), 3.) * vec3(1., .94, .82) * (.12 + diffuseColor.rgb);
      #include <output_fragment>`);
  };
  return mat;
};
const S_M = (c, o = {}) => { const { kind, up, sc = 3, st = .7, bp, gl, rim, fill, toon, ...r } = o; return detail(M(c, Object.assign({ flatShading: false }, r)), { k: kind || (r.vertexColors ? 'attr' : 'hide'), sc, st, bp, gl, rim, fill, up, toon }); };
const W_KIND = { rock: 'boulder', bark: 'oak', dirt: 'path', grass: 'turf' }, W_M = (c, kind, sc = .6, o) => window.SURF && SURF.ready ? SURF.wear(M(c, Object.assign({ flatShading: false }, o)), { layer: W_KIND[kind], size: 1.4 / sc }) : detail(M(c, Object.assign({ flatShading: false }, o)), { map: 'world', k: kind, sc, st: .95, bp: .05, gl: [10, .03], rim: .05, up: kind === 'bark' });
let envTex = null; const steel = (c = 0xdfe8ee, rough = .3) => new T.MeshStandardMaterial({ color: c, metalness: .92, roughness: rough, envMap: envTex, envMapIntensity: .85 });

/* ---------- Foliage: alpha-cut leaf cards whose normals follow the crown, so light wraps around it ---------- */
const leafTex = kind => leafTex[kind] || (leafTex[kind] = (() => {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), g = (l, w = 0) => `rgb(${clamp(l * 255 + w, 0, 255) | 0},${clamp(l * 255, 0, 255) | 0},${clamp(l * 235 - w, 0, 255) | 0})`;
  const leaf = (px, py, a, s, l, f) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = g(l, rand(14, -8)); f(s, l); x.restore(); };
  const oval = (s, l) => { x.beginPath(); x.moveTo(0, -s); x.quadraticCurveTo(s * .72, -s * .1, 0, s); x.quadraticCurveTo(-s * .72, -s * .1, 0, -s); x.fill(); x.strokeStyle = g(l * 1.25); x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, -s * .85); x.lineTo(0, s * .9); x.stroke(); };
  const star = (s, l) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.57, r = i % 2 ? s * .42 : s * (i === 4 || i === 6 ? .72 : 1.05); x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.fill(); x.strokeStyle = g(l * .75); x.lineWidth = 1.1; for (const a of [-1.57, -.31, -2.83]) { x.beginPath(); x.moveTo(0, s * .7); x.lineTo(Math.cos(a) * s * .8, Math.sin(a) * s * .8); x.stroke(); } };
  const bloom = (s, l) => { for (let i = 0; i < 5; i++) { const a = i * 1.257; x.fillStyle = g(Math.min(1, l * (1 + (i % 2) * .08))); x.beginPath(); x.ellipse(Math.cos(a) * s * .48, Math.sin(a) * s * .48, s * .46, s * .3, a, 0, 7); x.fill(); } x.fillStyle = '#e8c25a'; x.beginPath(); x.arc(0, 0, s * .17, 0, 7); x.fill(); };
  if (kind === 'pine') { // drooping bough, base at the first row, with snow on its upper side
    const sprig = (ax, ay, a, len, w) => { x.strokeStyle = '#4a3a2c'; x.lineWidth = w; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax + Math.sin(a) * len, ay + Math.cos(a) * len); x.stroke(); for (let i = 0; i < len / 1.9; i++) { const t = i / (len / 1.9), px = ax + Math.sin(a) * len * t, py = ay + Math.cos(a) * len * t; for (const q of [-1, 1]) { const l = 17 * (1 - t * .45), b = a + q * rand(1, .6), v = rand(1, .6); x.strokeStyle = Math.random() < .3 ? `rgb(${215 + v * 35 | 0},${228 + v * 25 | 0},${240 + v * 14 | 0})` : `rgb(${46 * v | 0},${98 * v | 0},${76 * v | 0})`; x.lineWidth = 2.1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.sin(b) * l, py + Math.cos(b) * l); x.stroke(); } } };
    for (let i = 0; i < 9; i++) for (const q of [-1, 1]) sprig(128, 14 + i * 23, q * (1.1 - i * .05), 104 * (1 - i / 11), 3); sprig(128, 4, 0, 236, 5);
  } else if (kind === 'flower') { for (let i = 0; i < 13; i++) { const px = rand(226, 30), py = rand(235, 120), b = 128 + (px - 128) * .35; x.strokeStyle = '#5f8a4a'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(b, 0); x.quadraticCurveTo(b, py * .6, px, py); x.stroke(); leaf(lerp(b, px, .4), py * .42, rand(1, -1), 15, .5, oval); x.fillStyle = '#5f8a4a'; leaf(px, py, rand(6), rand(24, 15), rand(1, .86), bloom); } }
  else { const n = kind === 'broad' ? 120 : kind === 'maple' ? 80 : 70; for (let i = 0; i < n; i++) { const a = rand(6.283), r = 104 * Math.sqrt(Math.random()); leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + 1.57 + rand(.9, -.9), kind === 'broad' ? rand(23, 15) : rand(25, 17), .5 + .5 * i / n * rand(1, .75), kind === 'broad' ? oval : kind === 'maple' ? star : bloom); } }
  const px = x.getImageData(0, 0, N, N).data; let m = [0, 0, 0], k = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { m[0] += px[i]; m[1] += px[i + 1]; m[2] += px[i + 2]; k++; } for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 8) for (let q = 0; q < 3; q++) px[i + q] = m[q] / k;
  const t = new T.DataTexture(new Uint8Array(px), N, N, T.RGBAFormat); t.encoding = T.sRGBEncoding; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})());
const foliage = (tex, sway, o) => {
  const m = new T.MeshLambertMaterial(Object.assign({ vertexColors: true, side: T.DoubleSide }, tex && { map: tex, alphaTest: .42 }, o)); m.defines = { [sway]: '' }; m.userData.d = 1;
  m.onBeforeCompile = sh => {
    sh.uniforms.w = windU;
    sh.vertexShader = 'uniform float w;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wp = instanceMatrix[3].x * .3 + instanceMatrix[3].z * .23;
      #ifdef LEAF
        float wh = max(position.y - 1.2, 0.); transformed += vec3(sin(w * 1.1 + wp), 0., cos(w * .9 + wp)) * .035 * wh + vec3(sin(w * 2.9 + position.x * 5. + wp), sin(w * 2.5 + position.z * 6.) * .7, cos(w * 3.2 + position.y * 5.)) * .03;
      #else
        transformed.xz += vec2(sin(w * 1.7 + wp * 1.6) * .5 + sin(w * 3.3 + wp * 5.) * .2 + .25, cos(w * 1.4 + wp * 1.9) * .35) * position.y * position.y * .75;
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;').replace('#include <output_fragment>', `#if NUM_DIR_LIGHTS > 0
        outgoingLight += diffuseColor.rgb * directionalLights[0].color * pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 3.) * .5;
      #endif
      #include <output_fragment>`);
  }; return m;
};
const cards = (key, f) => G(key, () => {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  f((c, X, Y, n, s0, s1 = s0) => { const o = pos.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { pos.push(c.x + X.x * a + Y.x * b, c.y + X.y * a + Y.y * b, c.z + X.z * a + Y.z * b); nor.push(n.x, n.y, n.z); uv.push(a * .5 + .5, b * .5 + .5); const s = b < 0 ? s0 : s1; col.push(s, s, s); }); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new T.BufferGeometry(); [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]].forEach(q => g.setAttribute(q[0], new T.Float32BufferAttribute(q[1], q[2]))); g.setIndex(idx); return g;
});
const crownBlobs = v => { const b = [[0, 4.55, 0, 1.3]]; for (let k = 0; k < 6; k++) { const a = k * 1.047 + v; b.push([Math.cos(a) * (1.05 + (k + v) % 2 * .3), 3.35 + ((k * 2 + v) % 3) * .38, Math.sin(a) * (1.05 + (k + v) % 2 * .3), .92 + (k % 3) * .1]); } return b; };
const crown = (key, blobs, per, size, mid) => cards(key, card => { const up = new T.Vector3(0, 1, 0); blobs.forEach(q => { for (let i = 0; i < per; i++) {
  const d = new T.Vector3(rand(1, -1), rand(1, -.6), rand(1, -1)).normalize(), c = new T.Vector3(q[0], q[1], q[2]).addScaledVector(d, q[3] * rand(1.02, .62)), t = d.clone().addScaledVector(new T.Vector3(rand(1, -1), rand(1, -1), rand(1, -1)), .55).normalize();
  const X = new T.Vector3(rand(1, -1), rand(1, -1), rand(1, -1)).cross(t).normalize(), Y = t.clone().cross(X), s = size * rand(1.15, .8), n = d.clone().multiplyScalar(.7).addScaledVector(c.clone().sub(mid).normalize(), .6).addScaledVector(up, .3).normalize();
  const sh = clamp(.42 + (c.distanceTo(mid) / 2.1) * .42 + (c.y - mid.y) * .16 + d.y * .12, .34, 1.12) * rand(1.06, .9); card(c, X.multiplyScalar(s), Y.multiplyScalar(s), n, sh); } }); });
const pineCrown = v => cards('pine' + v, card => { for (let t = 0; t < 15; t++) { const y = 1.15 + t * .36, r = 1.95 * Math.pow(1 - t / 15.5, .85) + .16; for (let k = 0; k < 8; k++) for (let z = 0; z < 2; z++) {
  const a = (k + (t % 2) * .5 + v * .3) / 8 * 6.283 + rand(.2, -.2) + z * .35, o = new T.Vector3(Math.cos(a), -.28 - z * .22 - rand(.12), Math.sin(a)).normalize(), l = r * rand(1.08, .88) * .5, tw = z ? rand(1, -1) : 0, side = new T.Vector3(-Math.sin(a), tw, Math.cos(a)).normalize();
  card(o.clone().multiplyScalar(l).add(new T.Vector3(0, y, 0)), side.multiplyScalar(l * .62), o.clone().multiplyScalar(l), new T.Vector3(Math.cos(a) * .6, .75, Math.sin(a) * .6).normalize(), .42 + t * .012, .95 + t * .014); } } });
const tuft = v => G('tuftg' + v, () => { const pos = [], nor = [], col = [], idx = []; for (let i = 0; i < 7; i++) { const a = rand(6.283), r = rand(.2), h = rand(.52, .26), b = rand(.26, .08), w = rand(.03, .018), cx = Math.cos(a) * r, cz = Math.sin(a) * r, f = rand(6.283), o = pos.length / 3; for (let k = 0; k < 4; k++) { const t = k / 3, q = w * (1 - t * .92), l = b * t * t; [-1, 1].forEach(s => { pos.push(cx + Math.cos(a) * l + Math.cos(f) * q * s, h * t * (1 - t * .12), cz + Math.sin(a) * l + Math.sin(f) * q * s); nor.push(Math.cos(a) * .25, .95, Math.sin(a) * .25); const c = .5 + t * .75; col.push(c, c, c * .92); }); if (k < 3) idx.push(o + k * 2, o + k * 2 + 1, o + k * 2 + 2, o + k * 2 + 1, o + k * 2 + 3, o + k * 2 + 2); } } const g = new T.BufferGeometry(); [['position', pos], ['normal', nor], ['color', col]].forEach(q => g.setAttribute(q[0], new T.Float32BufferAttribute(q[1], 3))); g.setIndex(idx); return g; });
const trunk = v => sculpt('trunk' + v, ({ loft }) => { const c = 0xffffff, d = 0x9a9a9a, w = .1 * Math.sin(v * 2.1 + 1); loft([[0, -.5, 0, .5, .5], [0, 0, 0, .33, .33], [.03, .45, .02, .225, .225], [w, 1.5, -w * .5, .19, .19], [w * .4, 2.6, w, .15, .15], [0, 4, 0, .05, .05]], c, d, 14, 4);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + v; loft([[Math.cos(a) * .12, .42, Math.sin(a) * .12, .1, .1], [Math.cos(a) * .36, .08, Math.sin(a) * .36, .1, .09], [Math.cos(a) * .75, -.2, Math.sin(a) * .75, .04, .04]], c, d, 8); }
  crownBlobs(v).slice(1).forEach((b, i) => { const y = 1.75 + (i % 3) * .35; loft([[w * .6, y, 0, .1, .1], [b[0] * .45, y + .45, b[2] * .45, .07, .07], [b[0] * .85, b[1] - .15, b[2] * .85, .03, .03]], c, d, 8); }); }, 'bark');
const crag = () => G('crag', () => { // boulder: a sphere cut by random planes, then smoothed
  const g = new T.IcosahedronGeometry(1, 7), p = g.attributes.position, v = V(), pl = []; for (let i = 0; i < 17; i++) { const y = 1 - 2 * (i + .5) / 17, a = i * 2.4 + 1; pl.push([Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y), .7 + (i * 7 % 5) * .055]); }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1.02; pl.forEach(q => { const d = v.x * q[0] + v.y * q[1] + v.z * q[2]; if (d > .05) r = Math.min(r, q[3] / d); }); r += .025 * Math.sin(v.x * 9 + v.y * 5) * Math.sin(v.z * 8 - v.y * 4); p.setXYZ(i, v.x * r, v.y * r, v.z * r); }
  g.computeVertexNormals(); const n = g.attributes.normal, m = {}, key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 1e3)).join(); for (let i = 0; i < p.count; i++) { const k = key(i), q = m[k] || (m[k] = V()); q.x += n.getX(i); q.y += n.getY(i); q.z += n.getZ(i); } for (let i = 0; i < p.count; i++) { const q = m[key(i)], l = q.length(); n.setXYZ(i, q.x / l, q.y / l, q.z / l); } return g;
});
// drifting leaves, sparks, snow or petals around the player
let motes = null; const MOTE = [[70, 0xd8b04a, .17, -.7, .5], [110, 0xffa04a, .1, .9, .5], [320, 0xffffff, .1, -1.3, .4], [120, 0xffb3c4, .17, -.6, .7]];
const makeMotes = () => { if (motes) motes.material.map.dispose(); drop(motes); const [n, c, s] = MOTE[S.isle], a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = rand(18, -18); a[i * 3 + 1] = rand(11); a[i * 3 + 2] = rand(18, -18); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
  const k = document.createElement('canvas'); k.width = k.height = 32; const x = k.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); S.isle % 3 ? x.arc(16, 16, 9, 0, 7) : x.ellipse(16, 16, 14, 7, .7, 0, 7); x.fill(); motes = new T.Points(g, new T.PointsMaterial({ color: c, size: s, map: new T.CanvasTexture(k), alphaTest: .3, transparent: true, sizeAttenuation: true })); motes.frustumCulled = false; scene.add(motes); };
const tickMotes = dt => { const p = motes.geometry.attributes.position, [n, , , vy, sw] = MOTE[S.isle], wrap = (v, c, r) => v < c - r ? v + r * 2 : v > c + r ? v - r * 2 : v; for (let i = 0; i < n; i++) p.setXYZ(i, wrap(p.getX(i) + (Math.sin(time * 1.3 + i) * sw + .5) * dt, cam.position.x, 18), wrap(p.getY(i) + vy * (.6 + i % 5 * .2) * dt, P.y + 5, 6), wrap(p.getZ(i) + Math.cos(time * 1.1 + i * 2) * sw * dt, cam.position.z, 18)); p.needsUpdate = true; };
const rbox = () => G('rbox', () => { const g = new T.BoxGeometry(1, 1, 1, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, v = V(), q = V(), k = .22; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(clamp(v.x, k - .5, .5 - k), clamp(v.y, k - .5, .5 - k), clamp(v.z, k - .5, .5 - k)); v.sub(q).normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * k, q.y + v.y * k, q.z + v.z * k); } return g; });
const boulder = () => G('boulder', () => { const g = new T.IcosahedronGeometry(1, 6), p = g.attributes.position, n = g.attributes.normal, v = V(), f = (x, y, z) => .93 + .07 * Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.9 - y * 2.3) + .03 * Math.sin(x * 7 + z * 6); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const e = .04, r0 = f(v.x, v.y, v.z), nx = v.x - (f(v.x + e, v.y, v.z) - r0) / e, ny = v.y - (f(v.x, v.y + e, v.z) - r0) / e, nz = v.z - (f(v.x, v.y, v.z + e) - r0) / e, l = Math.hypot(nx, ny, nz); n.setXYZ(i, nx / l, ny / l, nz / l); p.setXYZ(i, v.x * r0, v.y * r0, v.z * r0); } return g; });
const add = (p, g, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
  const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); o.rotation.set(rx, ry, rz);
  o.castShadow = true; p.add(o); return o;
};
const group = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
const drop = o => { if (!o) return; o.parent && o.parent.remove(o); o.traverse(m => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); if (m.skeleton) m.skeleton.dispose(); if (Array.isArray(m.material)) m.material.forEach(mat => mat.dispose()); else if (m.material) m.material.dispose(); }); };

/* ---------- Terrain ---------- */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + S.isle * 74.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
const edge = a => R * (.9 + .1 * Math.sin(a * 3 + S.isle) * Math.cos(a * 2 + 1)); // seen from the middle of the floor
let run, record, caches=[];
const LAYOUT=2; // goes up when the same seed starts to give another cave
const newRun = () => ({layout:LAYOUT,seed:crypto.getRandomValues(new Uint32Array(1))[0],taken:[],dead:[]});
function selectDungeon(i, fresh=false){
  S.dungeons ||= {};
  // A shared entrance angle comes from the room's world snapshot.
  const key=online()?'party'+i:i, shared=PALS?.seeds?.[i] ?? (Math.round(S.den[i]*1e6)^Math.imul(i+1,2654435761))>>>0;
  if(fresh || !S.dungeons[key] || online() && S.dungeons[key].seed!==shared){
    S.dungeons[key]=newRun();if(online())S.dungeons[key].seed=shared;
  }
  record=S.dungeons[key];
  if(record.layout!==LAYOUT){
    // Saved room and chest numbers belong to the old cave. Keep what was earned,
    // and put loot nobody has picked up yet into the first chest.
    const {seed,entered,done,replay,rewardTier,loot}=record, left=Object.values(loot||{}).flat();
    record=S.dungeons[key]={...newRun(),seed,entered,done,replay,rewardTier};
    if(left.length)record.loot={0:left};
  }
  run=DUNGEON.generate(record.seed,i);
  run.seen=record.seen ||= []; // the map cells explored so far, filled in by worldmap.js
  CAVES.use(i,run).a=S.den[i];
  Object.assign(ARENA,CAVES.boss()); // every cave has its chamber somewhere else
}
function tunePack(e,id){
    if(!run.packs[id]||!e.den||e.boss)return;
    const {rank,roomId}=run.packs[id];
    if(roomId===2 || run.rooms.some(room=>room.id===roomId && room.type==='Elite patrol')){
      e.patrolGuard=true;
      const red=new T.MeshBasicMaterial({color:0xff273e});
      const marker=new T.Mesh(new T.ConeGeometry(.24,.34,4),red);
      marker.rotation.z=Math.PI;
      marker.position.y=.34;
      e.bar.b.add(marker);
      e.bar.c.material.color.setHex(0xff273e);
    }
    e.packId=id;e.rank=rank;e.face=(run.seed%359+id*79)*Math.PI/180;
    if(rank)e.name=(rank===2?'Champion ':'Elite ')+e.name;
    const strength=(1+run.tier*.15)*[1,1.45,2.45][rank];
    e.hp=e.max=Math.round(e.max*strength);e.dmg*=1+rank*.16+run.tier*.07;
    e.poiseM*=1+rank*.24;e.b.scale.setScalar(1+.11*rank);
}
function populateDungeon(){
  const i=S.isle,kind=i===0?'knight':ISLES[i].foes[0];
  run.packs.forEach(({x,z,boar},id)=>{
    if(!online()&&record.dead.includes(id))return;
    const e=birth(boar?'boar':kind,x,z+CAVES.CAVE_Z,true);
    tunePack(e,id);
    e.g.position.set(e.x,0,e.z);
  });
  if(S.open<=i||record.replay&&!record.done){spawnBoss();portal.visible=false;}else portal.visible=true;
  if(CHESTS)CHESTS.place(i);
}
const PIT_FATAL_DEPTH = 19.8;
let gates=[], footing=0, spanHint=false, spanPlatforms=[], activePit=null;
function buildSpan(){
  const cube=new T.BoxGeometry(1,1,1);
  const stone=W_M(0x617185,"rock",.85,{emissive:0x101724});
  const iron=new T.MeshLambertMaterial({color:0x313345,emissive:0x11101c});
  const light=color=>new T.MeshBasicMaterial({color});
  const edge=light(0x68ebff), amber=light(0xff963d), shadow=light(0x050612);
  function slab(parent,mat,x,y,z,w,h,d){
    const o=new T.Mesh(cube,mat);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
  }
  const span=new T.Group();span.position.z=CAVES.CAVE_Z;den.add(span);
  const [wall=stone,gravel=stone]=window.ROCKS?.caveMaterials||[];
  // Keep the walkable cap rectangular. Fracture only the rock beneath it.
  function outcrop(w,d,seed){
    const rim=[[-1,-1],[-1,.16],[-1,1],[.22,1],[1,1],[1,-.28],[1,-1],[-.19,-1]];
    const pos=[],rk=[];
    function tri(...points){
      for(const point of points){
        pos.push(...point);
        rk.push(point[1]===0?.17:.48,.12,.5,0);
      }
    }
    let ring=rim.map(([x,z])=>[x*w/2,0,z*d/2]);
    ring.forEach((a,i)=>tri([0,0,0],a,ring[(i+1)%8]));
    for(const level of [1,2]){
      const lower=rim.map(([x,z],i)=>{
        const n=Math.sin(seed+i*13+level*4), scale=level===1?1+.035*n:1;
        return [x*w/2*scale,level===1?-.65+n*.18:-DUNGEON.thickness,z*d/2*scale];
      });
      ring.forEach((a,i)=>{
        const j=(i+1)%8;
        tri(a,lower[i],ring[j]);tri(ring[j],lower[i],lower[j]);
      });
      ring=lower;
    }
    ring.forEach((a,i)=>tri(a,[0,-DUNGEON.thickness,0],ring[(i+1)%8]));
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('rk',new T.Float32BufferAttribute(rk,4));
    geo.computeVertexNormals();
    geo.addGroup(0,24,0);geo.addGroup(24,pos.length/3-24,1);
    const rock=new T.Mesh(geo,[gravel,wall]);rock.receiveShadow=true;
    return rock;
  }
  // One continuous shaft. The rim and the last ring meet the floor meshes exactly.
  function pitRock(pit){
    const pos=[],rk=[],indices=[];
    const rows=40, nx=20, nz=Math.round((pit.south-pit.north)*2);
    function grid(cols,lines,vertex){
      const start=pos.length/3;
      for(let j=0;j<=lines;j++)for(let i=0;i<=cols;i++){
        vertex(i,j);
        if(!i||!j)continue;
        const d=pos.length/3-1,c=d-1,b=d-cols-1,a=b-1;
        indices.push(a,c,b,b,c,d);
      }
    }
    function face(x,z,dx,dz,n){
      grid(n,rows,(i,j)=>{
        const t=j/rows,X=x+dx*i*.5,Z=z+dz*i*.5;
        const wave=Math.sin(X*1.4+Z*.7+j*.56)+.5*Math.sin(Z*2.8-X*3+j*2.2);
        const cut=(.25+.15*wave)*Math.min(1,i,n-i,j,rows-j);
        pos.push(X+dz*cut,-20*t,Z-dx*cut);
        rk.push(.26+.39*t+.075*wave,.24+.14*wave,.42,.76*Math.sqrt(t));
      });
    }
    const left=pit.x-5,right=pit.x+5;
    face(left,pit.north,1,0,nx);
    face(right,pit.north,0,1,nz);
    face(right,pit.south,-1,0,nx);
    face(left,pit.south,0,-1,nz);
    const sides=indices.length;
    grid(nx,nz,(i,j)=>{
      const relief=i&&j&&i<nx&&j<nz ? .05*Math.sin(i*4+j*9) : 0;
      pos.push(left+i*.5,-20+relief,pit.north+j*.5);
      rk.push(.6+relief,.3,.38,.78);
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('rk',new T.Float32BufferAttribute(rk,4));
    geo.setIndex(indices);geo.computeVertexNormals();
    geo.addGroup(0,sides,0);geo.addGroup(sides,indices.length-sides,1);
    const shaft=new T.Mesh(geo,[wall,gravel]);shaft.receiveShadow=true;
    return shaft;
  }
  const spikeGeo=new T.ConeGeometry(1,1,6);
  const spikeMat=new T.MeshStandardMaterial({color:0x514448,roughness:.74,flatShading:true,emissive:0x210d09,fog:false});
  if(run.spikes.length){
    // Blender export, one triangle list per material.
    const colors=[0x343340,0xb78046,0xc7cedd,0x626479,0xff5930];
    CAVE_SPIKES.forEach((vertices,i)=>{
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geometry.computeVertexNormals();
      const material=i===4?light(colors[i]):new T.MeshStandardMaterial({color:colors[i],metalness:.28,roughness:.42});
      const traps=new T.InstancedMesh(geometry,material,run.spikes.length);
      run.spikes.forEach(({x,z},j)=>traps.setMatrixAt(j,new T.Matrix4().makeTranslation(x,0,z)));
      span.add(traps);
    });
  }
  spanPlatforms=[];
  for(const pit of run.pits){
  const center=(pit.north+pit.south)/2, length=pit.south-pit.north;
  span.add(pitRock(pit));
  const rows=Math.floor(length-1), spikes=new T.InstancedMesh(spikeGeo,spikeMat,rows*10);
  const spike=new T.Object3D();
  for(let i=0;i<spikes.count;i++){
    const a=i*17.3+pit.south,b=i*5.8,h=1.65+.56*Math.sin(a)+.28*Math.cos(b);
    spike.position.set(pit.x-4.5+i%10+.13*Math.cos(a),-20+h/2,pit.north+1+Math.floor(i/10)+.14*Math.sin(b));
    spike.scale.set(.46,h,.46);
    spike.rotation.set(.11*Math.sin(a),b,.12*Math.cos(b));
    spike.updateMatrix();spikes.setMatrixAt(i,spike.matrix);
  }
  span.add(spikes);
  for(const sign of [-1,1]){
    slab(span,amber,pit.x,.025,center+sign*length/2,9,.04,.12);
  }
  spanPlatforms.push(...pit.steps.map(step=>{
    const {x,z,w,d,y}=step, platform=new T.Group();
    platform.position.set(x,y,z);
    span.add(platform);
    platform.add(outcrop(w,d,z));
    slab(platform,edge,0,.012,0,.4,.02,.4).rotation.y=Math.PI/4;
    return {step,platform,pit};
  }));
  }
  footing=0;spanHint=false;
  gates=run.gates.map(g=>{
    const bars=new T.Group();span.add(bars);bars.position.set(g.x,0,g.z);
    for(let i=-8;i<=8;i++)slab(bars,iron,i*.8,4,0,.18,8,.28);
    for(const y of [.35,2.7]){
      slab(bars,iron,0,y,0,14,.34,.4);
      slab(bars,amber,0,y,.21,14,.055,.03);
    }
    slab(bars,amber,0,1.52,.24,1.25,1.25,.15).rotation.z=Math.PI/4;
    slab(bars,iron,0,1.52,.34,1,1,.15).rotation.z=Math.PI/4;
    slab(bars,amber,0,1.52,.44,.38,.38,.15).rotation.z=Math.PI/4;
    return {...g,bars,left:null};
  });
}
const defenders=rooms=>foes.filter(e=>e.hp>0&&e.packId!==undefined&&rooms.includes(run.packs[e.packId]?.roomId)).length;
function checkGates(dt){
  for(const {step,platform,pit} of spanPlatforms){
    const previous=step.x;
    step.x=DUNGEON.stoneX(step,time);
    step.travel=step.x-previous;
    platform.position.x=step.x;
    if(!P.jump && activePit===pit && footing===pit.steps.indexOf(step)+1)P.x+=step.x-previous;
  }
  for(const g of gates){
    const before=g.left;
    g.left=defenders(g.rooms);
    if(!g.left){
      if(before) {say(g.label+' defeated • Gate opened',2.5);sfx.heavy()}
      g.bars.position.y=before===null?9:Math.min(9,g.bars.position.y+dt*6);
      g.bars.visible=g.bars.position.y<9;
    }
    const dz=P.z-CAVES.CAVE_Z-g.z;
    if(g.bars.position.y<2.3 && dz<.6){
      P.z=CAVES.CAVE_Z+g.z+.6;
      if(g.left&&sayT<=0)say(g.label+' • '+g.left+' remaining',2);
    }
  }
  const dz=P.z-CAVES.CAVE_Z-run.pit.south;
  if(dz>7)spanHint=false;
  if(!spanHint&&dz<4&&dz>0&&!gates[0].left){
    spanHint=true;say('Aim for the blue diamonds • Jump near the edge',3);
  }
}
function puzzleAt(z){
  return run.pits.find(pit=>z<pit.south+1 && z>pit.north-1);
}
function spanGround(p,ground){
  if(!cave||!run?.pits)return ground;
  const pit=puzzleAt(p.z-CAVES.CAVE_Z);
  if(!pit){activePit=null;return p.y<-.22?-21:ground;}
  if(activePit!==pit){
    activePit=pit;
    footing=p.z-CAVES.CAVE_Z>pit.south?0:pit.steps.length+1;
  }
  DUNGEON.blockSides(pit,p,p.startX??p.x,p.startZ??p.z,CAVES.CAVE_Z);
  const k=DUNGEON.surface(pit,p.x,p.z-CAVES.CAVE_Z,p.y),top=pit.steps[k-1]?.y||0;
  if(k<0||p.y<top-.22)return -21;
  return top;
}
function caveRoom(){
  const z=P.z-CAVES.CAVE_Z;
  const pit=puzzleAt(z);
  if(pit)return {id:pit.south,type:pit.name,x:pit.x,z:(pit.south+pit.north)/2,r:5};
  let closest=null, distance=Infinity;
  for(const room of run.rooms){
    const d=Math.hypot(P.x-room.x,z-room.z);
    if(d<room.r+2.5 && d<distance){closest=room;distance=d;}
  }
  return closest;
}
function routeGoal(room){
  if(!cave||!gates.length)return;
  if(room){
    if(activePit && room.id===activePit.south)return [activePit===run.pits[1]?'Jump as the moving stones come together':'Climb across the narrow stones',Math.min(footing,activePit.steps.length)+' / '+activePit.steps.length];
    const left=defenders([room.id]), count=left+' left';
    if(room.id===3)return left?['Defeat the ambush'+(run.spikes.length?' and avoid the spikes':''),count]:
      [run.spikes.length?'Dodge the spikes and reach the next crossing':'Continue to the upper crossing',''];
    const cache=run.loot.findIndex(q=>q.roomId===room.id);
    if(cache>=0 && !record.taken.includes(cache)){
      if(record.loot?.[cache]?.length)return ['Collect the remaining chest rewards',''];
      if(left)return [room.type==='Champion'?'Defeat the Champion to reveal the chest':'Defeat all enemies in this room to reveal the chest',count];
      return ['Open the revealed chest',''];
    }
    switch(room.type){
      case 'Entrance': return ['Follow the tunnel to the patrol',''];
      case 'Hidden cache':
      case 'Treasury':
        return ['Treasure collected',''];
      case 'Lookout':
        if(gates[0].left) return ['Defeat the patrol to open the gate',gates[0].left+' left'];
        break;
      case 'Elite patrol':
        if(left) return ['Defeat the elite patrol',count];
        break;
      case 'Guard post':
        if(left) return ['Clear the guard post',count];
        break;
      case 'Champion':
        if(left) return ['Defeat the Champion to release the seal',count];
        break;
      case 'Guardian': return;
    }
  }
  if(gates[0].left)return ['Clear the patrol to open the first gate',gates[0].left+' left'];
  if(P.z>CAVES.CAVE_Z+run.pits[1].north)return ['Jump across the broken span',footing+' / '+run.pit.steps.length];
  if(gates[1].left)return [defenders([4])?'Clear the guard post':'Find and defeat the Champion',gates[1].left+' left'];
  if(room?.type!=='Guardian' && !sealed() && boss?.hp>0)return ['Enter the Guardian’s chamber',''];
}
function dressDungeon(){
  buildSpan();
  caches=run.loot.map((p,id)=>{
    const template=CHESTS.make(S.isle);
    const model=template.body.clone(true);
    const lid=model.children[template.body.children.indexOf(template.lid)];lid.rotation.x=record.loot?.[id]?-1.78:0;
    for(const part of [template.pool,template.rays,template.halo,...template.ghosts]){
      const j=template.body.children.indexOf(part);if(j>=0)model.children[j].visible=false;
    }
    model.traverse(o=>{if(o.isMesh){o.material=o.material.clone()}});
    model.position.set(p.x,.05,p.z+CAVES.CAVE_Z);model.scale.setScalar(.69);
    model.visible=false;den.add(model);
    const lamp=new T.PointLight(0xffcd65,1.5,5);lamp.position.y=2;model.add(lamp);
    return {id,model,lid,roomId:p.roomId};
  });

}
function dungeonTick(){
  if(!cave||cine||state!=='play'||going||P.hp<=0)return;
  for(const {model,id,roomId} of caches){
    const pos=model.position;
    if(record.taken.includes(id))continue;
    if(!record.loot?.[id] && defenders([roomId])){model.visible=false;continue}
    if(!model.visible){
      model.visible=true;model.userData.ready=time+.8;
      if(dist(P,pos)<20){burst(pos.x,.65,pos.z,24,0xffda85);say('Room cleared • Treasure revealed',2)}
    }
  }
}
function cacheInReach(){
  if(!cave || P.jump || P.hp<=0 || going || cine)return;
  return caches.find(({id,model,roomId})=>model.visible && !record.taken.includes(id)
    && time>=model.userData.ready && dist(P,model.position)<=2.1 && (record.loot?.[id] || !defenders([roomId])));
}
function openCache(){
  const cache=cacheInReach();
  if(!cache)return;
  if(record.loot?.[cache.id] || !online() || !PALS.seeds){
    grantCache({id:cache.id,seed:run.seed});
    return;
  }
  if(cache.requestedUntil>time)return;
  cache.requestedUntil=time+1;
  PALS.claim(S.isle,run.seed,cache.id);
}
function rollCache(id){
  const roll=DUNGEON.roll(run,id), items=[];
  if(roll.gear)items.push({kind:'gear',id:DROPS.drop(S.isle,roll.rnd),amount:1});
  if(roll.trait){
    const pool=TRAITS.map((_,i)=>i).filter(i=>rooted(i)&&S.traits[i]<TRAIT_RANKS);
    if(pool.length)items.push({kind:'trait',id:pool[Math.floor(roll.rnd()*pool.length)],amount:1});
    else roll.coins+=50*(S.isle+1);
  }
  if(roll.coins)items.push({kind:'coin',amount:roll.coins});
  return items;
}
function takeChestLoot(item){
  switch(item.kind){
    case 'gear': {
      const bag=CITY.gearOf(S)[item.id[0]], index=+item.id.slice(1);
      if(bag.includes(index))S.coin+=TRADE.price(item.id);
      else bag.push(index);
      return 1;
    }
    case 'supply':
      return SUPPLIES.add(S,item.id,item.amount);
    case 'trait': {
      const i=item.id;
      if(S.traits[i]>=TRAIT_RANKS || !rooted(i))S.coin+=50*(S.isle+1);
      else{
        const hp=maxHp(),en=maxEn();
        S.cacheRanks=(S.cacheRanks||0)+1;
        S.traits[i]++;
        P.hp+=maxHp()-hp;
        P.en+=maxEn()-en;
        drawArts();
      }
      return 1;
    }
    case 'point':
      S.bossChestPoints ||= [];
      if(!S.bossChestPoints.includes(S.isle))S.bossChestPoints.push(S.isle);
      drawArts();
      return 1;
    case 'coin':
      S.coin+=item.amount;
      return item.amount;
  }
  return 0;
}
function grantCache({seed,id}){
  const chest=caches[id];
  if(!chest || seed!==run.seed || record.taken.includes(id))return;
  const loot=record.loot ||= {};
  const first=!loot[id];
  if(first){loot[id]=rollCache(id);store();}
  if(state!=='play' || cacheInReach()!==chest)return;
  const {model,lid}=chest;
  lid.rotation.x=-1.78;
  model.rotation.y=Math.atan2(P.x-model.position.x,P.z-model.position.z);
  if(first)burst(model.position.x,1,model.position.z,20,0xffc453);
  CHESTS.cache({
    items:loot[id],title:run.loot[id].guard?'Champion’s Chest':'Dungeon Chest',name:run.name,
    take:takeChestLoot,
    changed:()=>{
      if(!loot[id].length){
        record.taken.push(id);
        delete loot[id];
      }
    }
  });
}
function announceDungeon(){
  const allies=standing().map(c=>c.d.name);
  banner(run.rarity+'  ·  '+run.name,'Floor '+(S.isle+1)+'  •  Lv. '+(ISLES[S.isle].boss.lvl+run.tier)+'  •  '+(allies.join(', ')|| (online()?'Party':'Solo'))+'  /  '+run.mods.join('  ·  '),5);
}

const setFloor = i => { // where everything stands on this floor
  const p = CAVES.use(i), city = CITY && i === 0; R = p.R; F.x = 0; F.z = city ? 526 : 0; ROAD[0] = city ? -364 : -315; ROAD[1] = city ? 325 : 232; Object.assign(CAMP, city ? { x: -26, z: 214 } : { x: 0, z: 236 }); Object.assign(ARENA, CAVES.boss());
  drawPals(); if (!Number.isFinite(S.den[i])) S.den[i] = +drawDen(i).toFixed(3); for (let k = 1, a = S.den[i]; k < 126 && !denFits(S.den[i]); k++) S.den[i] = +(a + (k % 2 ? 1 : -1) * (k + 1 >> 1) * .05).toFixed(3); // a cave from a game with smaller floors may have to move over a little
  selectDungeon(i); p.a = S.den[i]; Object.assign(MOUTH, denAt(p.a)); WILDS.plan(); const q = S.spots[i]; if (!Array.isArray(q) || !spotFits(q[0], q[1])) S.spots[i] = drawSpot(i);
};
const roadX = z => { z -= F.z; return (Math.sin(z * .019 + 1) * 30 + Math.sin(z * .044) * 8) * smooth(Math.min(z - ROAD[0], ROAD[1] - z) / 60); };
const roadD = (x, z) => { const q = clamp(z, F.z + ROAD[0], F.z + ROAD[1]), s = (roadX(q + 1) - roadX(q - 1)) / 2; return Math.hypot((x - F.x - roadX(q)) / Math.sqrt(1 + s * s), z - q); }; // metres to the main road
const pathD = (x, z) => Math.min(roadD(x, z), WILDS.trailD(x, z)); // to the next road or trail, see wilds.js
const inland = (x, z) => edge(Math.atan2(z - F.z, x - F.x)) - Math.hypot(x - F.x, z - F.z); // metres to the cliff, below 0 past it
const rawHeight = (x, z) => joined() ? CITY.height(x, z) : 0; // under the city. Everything else is in wilds.js and land.js
const height = (x, z) => z < -2000 ? indoors() ? INDOORS.height(x, z) : 0 : z > CAVES.NORTH ? 0 : WILDS.at(x, z, rawHeight);
// New places for every new game: drawn once, kept in the save, and away from where they were in the game before
const LAST = k => i => ((S.last || {})[k] || [])[i];
const drawPals = () => ISLES.forEach((I, i) => { const l = ROSTER.filter(q => q.isle === i).map(q => q.id); if (!l.includes(S.pals[i])) S.pals[i] = S.party.find(q => l.includes(q)) || S.beat.find(q => l.includes(q)) || pick(l); });
const host = i => S.party.includes(S.pals[i]) ? S.beat.find(q => byId(q).isle === i && !S.party.includes(q)) : S.pals[i]; // who waits on a floor. In games from before, someone you won over earlier takes the place of the one who left with you
const denAt = a => { const d = edge(a) - 15; return { x: F.x + Math.cos(a) * d, z: F.z + Math.sin(a) * d, face: Math.atan2(-Math.cos(a), -Math.sin(a)) }; };
const denFits = a => { const m = denAt(a); return roadD(m.x, m.z) > 40 && Math.hypot(m.x - CAMP.x, m.z - CAMP.z) > 60 && !(joined() && Math.hypot(m.x, m.z) < 250); };
const drawDen = i => { const was = LAST('den')(i), ok = a => { return denFits(a) && !(Number.isFinite(was) && Math.cos(a - was) > .7); }; let a = CAVES.HOME[i]; for (let q = 0; q < 400; q++) { const b = rand(Math.PI, -Math.PI); if (ok(b)) { a = b; break; } } return a; };
const spotFits = (x, z) => pathD(x, z) > 4.5 && Math.hypot(x - CAMP.x, z - CAMP.z) > 24 && Math.hypot(x - MOUTH.x, z - MOUTH.z) > 30 && inland(x, z) > 15 && !(joined() && Math.hypot(x, z) < 215) && WILDS.open(x, z, 2.5) && WILDS.slope(x, z) < .4;
const drawSpot = i => { const was = LAST('spots')(i); for (let q = 0; q < 600; q++) { const [x, z] = openSpot(); if (spotFits(x, z) && !(q < 500 && was && Math.hypot(x - was[0], z - was[1]) < 40)) return [+x.toFixed(1), +z.toFixed(1)]; } return [F.x + 24, F.z + 10]; };
let solids = [], gate, portal;
let townWorld = null, field = null, den = null, chunks = [], built = -1; // field: the open land, den: the cave. Only the one you are in is drawn
const leaveWorld = () => { if (townWorld && townWorld.parent) townWorld.parent.remove(townWorld); drop(world); }; // the city is built once and kept
const raiseTown = () => { if (!townWorld) { townWorld = new T.Group(); CITY.build(townWorld); } world.add(townWorld); };
// Draws every person, enemy, building and effect here once, out of sight, so nothing has to be prepared while you play
const samples = () => { const all = [bar(new T.Group(), 0).b, new T.Mesh(ball(), new T.MeshBasicMaterial()), ...[.4, 1].map(o => new T.Mesh(G('wring'), telMat(o))), new T.Mesh(G('wring'), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false }))]; all.forEach(o => { o.position.y = -300; }); return all; };
let readying = false; const ready = async (told = () => {}) => {
  if (!window.SMOOTH || readying) return; const at = cave; readying = true; try {
  if (window.VISTA) await VISTA.done();
  const to = post ? post.main : null, folk = [hero, ...party, ...foes, ...(joined() ? CITY.folk.filter(c => c.body && !c.small).slice(-3).map(c => ({ b: c.g })) : [])], two = !joined(), fx = v => [...(FX ? FX.warm(folk, v || !two ? 6 : 2) : []), ...samples()]; if (boss && boss.prep) boss.prep();
  const turns = two ? [false, true, true, false, false] : [false, true, true]; for (let i = 0; i < turns.length; i++) { const v = turns[i]; setCave(v); SMOOTH.prime(cam, to, [v ? field : den, v ? townWorld : null, v ? WILDS.root : null, ...foes.filter(e => !!e.den !== v).map(e => e.g)], fx(v)); SMOOTH.settle(); await told(1 - .5 ** (i + 1)); } // shadows still follow the picture before, hence the repeats
  setCave(at); if (airy()) { AIR.fresh(); present(); } SMOOTH.settle(); await told(1);
  } catch (e) { console.warn(e); setCave(at); } finally { readying = false; }
};
const goBar = c => { const b = document.createElement('div'), i = document.createElement('i'); b.id = 'goB'; b.append(i); c.append(b); return v => { i.style.transform = `scaleX(${v})`; return LOAD.paint(); }; }; // the same bar on the cover between places
// Going to another place: a short loading screen covers the building of it
let going = false; const pauseFor = ms => new Promise(q => setTimeout(q, ms)), loaded = () => Promise.race([Promise.all([hero.model && hero.model.ready, boss && boss.loaded]).catch(() => {}), pauseFor(6000)]);
const travel = async (name, f, word = 'Travelling to ') => {
  if (going) return; going = true; const was = built, c = $('going'); state = 'pause'; c.textContent = word + (CITY && name === CITY.NAME ? 'the ' : '') + name; const go = goBar(c); c.style.visibility = 'visible'; c.style.opacity = 1; await pauseFor(220);
  try { await go(.08); await f(); if (built !== was) { state = 'pause'; await go(.4); await loaded(); await go(.5); await ready(v => go(.5 + .5 * v)); resume(); } else await go(1); } finally { going = false; c.style.opacity = 0; setTimeout(() => { if (!going) c.style.visibility = 'hidden'; }, 160); }
};
const wayId = () => stone.id, wayName = id => id === 'town' ? CITY.NAME : id >= 10 ? 'Far ' + ISLES[id - 10].name : ISLES[id].name; // 10 and up: the second waystone of a floor, at the other end of its road
const wayAt = id => id === 'town' ? CITY.WAYSPOT : id >= 10 ? WILDS.far : { x: CAMP.x - 6.5, z: CAMP.z - 7.5 };
const raiseStones = () => { wayT = 0; stones.forEach(q => q.g.parent && drop(q.g)); stones = (joined() ? ['town', 0, 10] : [S.isle, S.isle + 10]).map(id => { const at = wayAt(id); return Object.assign(WAY.make(world, at.x, height(at.x, at.z), at.z, S.way.includes(id)), { id }); }); stone = stones[0]; };
let townGreen = null; const townPlants = (w, trees, shrubs, blooms) => { // the isles' own trees, shrubs and flowers
  if (window.FLORA && FLORA.green) { townGreen = { trees, shrubs, blooms }; return; } // wilds.js plants them together with everything else
  const D = new T.Object3D(), c = new T.Color(), inst = (g, m, l, sh) => { if (!l.length) return; const o = new T.InstancedMesh(g, m, l.length); o.castShadow = sh; o.receiveShadow = false; o.frustumCulled = false; l.forEach((e, i) => { D.position.set(e[0], e[1], e[2]); D.scale.set(e[3], e[4], e[5]); D.rotation.set(0, e[6], 0); D.updateMatrix(); o.setMatrixAt(i, D.matrix); if (e[7] !== undefined) o.setColorAt(i, c.set(e[7])); }); w.add(o); return o; };
  const mid = new T.Vector3(0, 3.8, 0), lt = leafTex('broad'), leafM = foliage(lt, 'LEAF'), cut = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: lt, alphaTest: .42 }), barkM = W_M(0x7d5c42, 'bark', .9, { vertexColors: true });
  // trees are grouped by district so that the ones behind you cost nothing
  const sect = {}; trees.forEach((t, i) => { const k = Math.floor(t[0] / 66) + '|' + Math.floor(t[2] / 66) + '|' + i % 3; (sect[k] = sect[k] || []).push(t); });
  for (const k in sect) { const v = +k.split('|')[2], l = sect[k].map(t => [t[0], t[1], t[2], t[3], t[3], t[3], t[4], t[5]]), a = inst(trunk(v), barkM, l.map(q => q.slice(0, 7)), true), b = inst(crown('towncrown' + v, crownBlobs(v), 34, .56, mid), leafM, l, true); b.customDepthMaterial = cut; const s = new T.Sphere(); l.forEach((q, i) => { const p = new T.Sphere(new T.Vector3(q[0], q[1] + 3 * q[3], q[2]), 4 * q[3]); i ? s.union(p) : s.copy(p); }); [a, b].forEach(o => { o.frustumCulled = true; o.geometry = o.geometry.clone(); o.geometry.boundingSphere = s; }); }
  inst(crown('townshrub', [[0, .75, 0, .85], [.5, .6, .2, .6], [-.5, .55, -.3, .65]], 16, .5, new T.Vector3(0, .5, 0)), leafM, shrubs, false);
  inst(cards('bloomc', card => { for (let k = 0; k < 3; k++) { const a = k * 1.047; card(new T.Vector3(0, .95, 0), new T.Vector3(Math.cos(a), 0, Math.sin(a)), new T.Vector3(0, 1, 0), new T.Vector3(0, 1, 0), .75, 1.1); } }), foliage(leafTex('flower'), 'GRASS'), blooms, false);
};
const townFar = w => window.VISTA ? VISTA.threads : null;
const daylight = () => { // the light on the open land. On floor 1 the city's clock takes over from here
  const I = ISLES[S.isle], c = new T.Color(); sky.visible = true; sunFor(joined()); if (joined()) { CITY.tick(0, P); return WILDS.breathe(CITY.night, 1); }
  scene.fog.color.set(I.fog); sky.material.uniforms.a.value.set(I.sky[0]); sky.material.uniforms.b.value.set(I.sky[1]);
  if (airy()) { // atmos.js holds the light of each floor
    const L = AIR.LIGHT[S.isle]; sky.material.uniforms.a.value.set(L.sky[0]); sky.material.uniforms.b.value.set(L.sky[1]); scene.fog.color.set(L.sky[1]); sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; hemi.color.set(L.sky2[0]); hemi.groundColor.set(L.ground[0]).multiplyScalar(L.ground[1]); hemi.intensity = L.sky2[1]; return WILDS.breathe(0, 1); }
  sun.color.set(I.sun); sun.intensity = I.sunI * 1.14; hemi.color.set(I.amb).lerp(c.set(0xffffff), .45); hemi.groundColor.set(I.ground).lerp(c.set(0x9a8272), .6); hemi.intensity = .6; WILDS.breathe(0, 1);
};
const cavelight = () => { // underground: dark, with a little light from above so that everyone still throws a shadow
  const I = ISLES[S.isle], c = new T.Color(I.boss.glow); sky.visible = false; sunFor(false); scene.fog.near = run.has('Darkness')?4:12; scene.fog.far = run.has('Darkness')?29:82; scene.fog.color.set(0x0c0f16).lerp(c, .035); sun.color.set(0xcfdcf2); sun.intensity = .3; hemi.color.set(0x9fb0cc).lerp(c, .16); hemi.groundColor.set(0x4a3f38); hemi.intensity = .5;
};
const buildIsle = () => {
  const plot = [S.isle, S.den[S.isle], S.spots[S.isle],run.seed].join(); if (built === plot && world) return false; built = plot; const pal = S.spots[S.isle];
  leaveWorld(); world = new T.Group(); scene.add(world); solids = []; chunks = []; field = group(world); if (joined()) raiseTown();
  const I = ISLES[S.isle], c = new T.Color(), c2 = new T.Color();
  const sink = (x, z) => joined() ? .16 * (1 - smooth((Math.hypot(x, z) - 174) / 14)) : 0; WILDS.build({ pal, sink }); // the land and everything that grows on it
  const mk = (p, cl, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  if (window.VISTA) VISTA.build({ isle: S.isle, F, R, edge, joined: joined(), root: scene }); // the walls under the floor and the wide world beyond them

  const D = new T.Object3D();
  // plants and rocks are split into squares, so that only the ones near you and in view are drawn
  const inst = (g, m, list, shadow = true, far = 400, cell = 34) => {
    const sq = {}; list.forEach((e, i) => { const k = Math.floor(e[0] / cell) + '|' + Math.floor(e[2] / cell); (sq[k] = sq[k] || []).push([e, i]); }); if (!g.boundingSphere) g.computeBoundingSphere();
    return Object.values(sq).map(l => {
      const q = new T.BufferGeometry(); Object.assign(q.attributes, g.attributes); q.index = g.index; const o = new T.InstancedMesh(q, m, l.length), s = new T.Sphere(), p = new T.Sphere(); o.castShadow = shadow;
      l.forEach(([e], i) => { D.position.set(e[0], e[1], e[2]); D.scale.set(e[3], e[4], e[5]); D.rotation.set(e[6] || 0, e[7] || 0, 0); D.updateMatrix(); o.setMatrixAt(i, D.matrix); if (e[8] !== undefined) o.setColorAt(i, c.set(e[8])); p.copy(g.boundingSphere).applyMatrix4(D.matrix); i ? s.union(p) : s.copy(p); });
      q.boundingSphere = s; field.add(o); chunks.push({ o, x: s.center.x, z: s.center.z, r: s.radius, far }); return o;
    });
  };

  // camp: tents, rug, fire and the trader. Floor 1 has none: the city is next door, so only its waystone stands there
  world.userData.tam = world.userData.fire = null; [S.isle, S.isle + 10].forEach(k => { const w = wayAt(k); solids.push([w.x, w.z, 1.05]); });
  if (!joined()) {
  const camp = group(field, CAMP.x, height(CAMP.x, CAMP.z), CAMP.z);
  const tent = (x, z, r, col) => { const g = group(camp, x, 0, z); g.rotation.y = r; add(g, G('tent', () => new T.ConeGeometry(1, 1, 4)), S_M(col, { kind: 'cloth', sc: 2, st: .35, flatShading: true }), 0, 1.6, 0, 2.7, 3.2, 2.7, 0, .785); add(g, G('tent'), M(0x3b3040), 0, .95, 1.32, .85, 1.9, .85, 0, .785); add(g, cyl(), W_M(0x8a6248, 'bark', .55), 0, 3.4, 0, .06, 1, .06); add(g, box(), M(0xffe08a), .42, 3.75, 0, .8, .32, .04); solids.push([CAMP.x + x, CAMP.z + z, 2.3]); };
  tent(-8, 3, .9, 0xe4573d); tent(8, 4, -.9, 0x2b9c9f); tent(1, 10, Math.PI, 0xf3d9a0);
  const stall = group(camp, 6, 0, -4); stall.rotation.y = -.9;
  add(stall, box(), W_M(0x9a6b4a, 'bark', .55), 0, .5, 0, 2.6, 1, .9); [-1.2, 1.2].forEach(x => add(stall, cyl(), W_M(0x7a5238, 'bark', .55), x, 1.4, -.3, .06, 2.8, .06));
  for (let i = 0; i < 5; i++) add(stall, box(), S_M(i % 2 ? 0xfff6e4 : 0xe4573d, { kind: 'cloth', sc: 1 }), -1.2 + i * .6, 2.7, .1, .6, .07, 1.9, .25);
  [[-.8, 0xe4573d], [-.3, 0x2b9c9f], [.3, 0xffe08a], [.8, 0x8f6bb0]].forEach(s => { add(stall, cyl(), M(s[1]), s[0], 1.17, .05, .16, .3, .16); add(stall, cyl(), W_M(0x9a6b4a, 'bark', .55), s[0], 1.34, .05, .2, .05, .2); });
  const tam = world.userData.tam = makeFolk({ id: 'tam', coat: 0x7a4f86, trim: 0xffe08a, hair: 0xd9d4c8, skin: 0xb9805c, legs: 0x4a4038, style: 'short', beard: 1, apron: 1, wide: 1.1, eye: 0x6a4a2a, tails: .2 }); tam.g.position.set(0, 0, -.95); stall.add(tam.g); tam.pose(0, 0); solids.push([CAMP.x + 6, CAMP.z - 4, 1.4]);
  for (let i = 0; i < 7; i++) add(camp, crag(), W_M(I.rock, 'rock', .8), Math.cos(i * .9) * .9 - 2, .1, Math.sin(i * .9) * .9 - 1, .28);
  const fire = world.userData.fire = group(camp, -2, .08, -1); [0, 1, 2, 3].forEach(k => add(camp, sculpt('log', ({ loft }) => loft([[0, -.6, 0, .07, .07], [0, 0, 0, .085, .085], [0, .6, 0, .06, .06]], 0x6b4630, 0x3a2820, 10), 'fur'), S_M(0xffffff, { vertexColors: true, up: true, sc: 1.5 }), -2 + Math.sin(k * 1.57) * .22, .3, -1 + Math.cos(k * 1.57) * .22, 1, 1, 1, -Math.cos(k * 1.57) * .75, 0, Math.sin(k * 1.57) * .75));
  [[0, 0, .27, 0xf0521a, .95], [.1, .07, .19, 0xff7a20, .75], [-.11, -.05, .18, 0xf5661a, .7], [.02, .02, .13, 0xffd070, .55]].forEach(f => { add(fire, sculpt('flame', ({ loft }) => loft([[0, 0, 0, .3, .3], [.02, .22, 0, .95, .95], [-.05, .5, .04, .6, .6], [.05, .78, -.03, .25, .25], [0, 1, 0, .01, .01]], 0xffffff, 0xffffff, 14, 4)), new T.MeshBasicMaterial({ color: f[3], transparent: true, opacity: .8, depthWrite: false }), f[0], .1, f[1], f[2], f[4], f[2]).castShadow = false; });
  const fl = new T.PointLight(0xff9a4a, 1.1, 9, 2); fl.position.y = .9; fire.add(fl); solids.push([CAMP.x - 2, CAMP.z - 1, 1]);
  }

  // the hidden cave: its mouth out here, and the dungeon with the boss chamber, where the gate veil and the thread onward are
  buildDungeon(I);
  return true;
};
const buildDungeon = I => {
  den = CAVES.build(S.isle, { glow: I.boss.glow }); world.add(den); // the way in is behind falling water or hanging vines, see wilds.js
  const arena = group(den, ARENA.x, 0, ARENA.z), tm = new T.MeshBasicMaterial({ color: I.boss.glow });
  gate = new T.Mesh(new T.CylinderGeometry(ARENA_R + 1, ARENA_R + 1, 7, 64, 1, true), new T.MeshBasicMaterial({ color: I.boss.glow, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false })); gate.position.y = 3; arena.add(gate);
  portal = group(arena, 0, 0, 0); portal.visible = false;
  add(portal, G('hoop', () => new T.TorusGeometry(1.9, .16, 8, 40)), tm, 0, 2.3, 0, 1).castShadow = false;
  add(portal, cyl(), new T.MeshBasicMaterial({ color: I.boss.glow, transparent: true, opacity: .55 }), 0, 60, 0, .3, 120, .3).castShadow = false;

  dressDungeon();
  return true;
};

/* ---------- Characters ---------- */
const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/* ---------- Anime heads: one skull surface shared by skin, painted face and hair ---------- */
const FOLK = window.FOLK; // folk.js: the hero's build and face for everyone else
const HR = FOLK ? FOLK.HR : [[0, .013, .074, .046], [.01, .029, .08, .022], [.03, .049, .082, -.012], [.055, .064, .083, -.045], [.085, .0755, .084, -.072], [.115, .082, .085, -.09], [.15, .085, .084, -.1], [.18, .082, .076, -.098], [.21, .069, .056, -.082], [.235, .043, .028, -.052], [.25, .004, -.008, -.016]]; // height, half width, front, back
const headPt = (a, y, off = 0) => {
  let i = 0; while (i < HR.length - 2 && HR[i + 1][0] < y) i++; const at = k => HR[clamp(k, 0, HR.length - 1)], t = clamp((y - HR[i][0]) / (HR[i + 1][0] - HR[i][0]), 0, 1), [w, zf, zb] = [1, 2, 3].map(q => cat(at(i - 1)[q], at(i)[q], at(i + 1)[q], at(i + 2)[q], t));
  const s = Math.sin(a), k = Math.cos(a), f = k > 0 ? .88 : 1, x = Math.max(.002, w) * Math.sign(s) * Math.pow(Math.abs(s), f), z = (zf + zb) / 2 + (zf - zb) / 2 * Math.sign(k) * Math.pow(Math.abs(k), f), n = k > 0 ? .0125 * Math.exp(-Math.pow(x / .0075, 2)) * Math.exp(-Math.pow((y - .064) / (y < .064 ? .008 : .02), 2)) : 0;
  return [x + s * off, y, z + k * off + n];
};
const skin3 = (key, nu, nv, fa, fy, fo, c, uv) => G(key, () => { const pos = [], col = [], dk = [], uvs = [], idx = [], q = new T.Color(c); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = fa(i / nu), y = fy(j / nv, a), p = headPt(a, y, fo(j / nv, a)); pos.push(...p); col.push(q.r, q.g, q.b); dk.push(.05, 0, 0, 0); uvs.push((p[0] + .09) / .18, y / .2); if (i < nu && j < nv) { const o = j * (nu + 1) + i, r = o + nu + 1; idx.push(o, o + 1, r, o + 1, r + 1, r); } }
  const g = new T.BufferGeometry(); [['position', pos, 3], ['color', col, 3], ['dk', dk, 4], ['uv', uvs, 2]].forEach(e => { if (e[0] !== 'uv' || uv) g.setAttribute(e[0], new T.Float32BufferAttribute(e[1], e[2])); }); g.setIndex(idx); g.computeVertexNormals(); return g; });
const css = (c, k = 1, a = 1) => { const n = [16, 8, 0].map(s => clamp((c >> s & 255) * k, 0, 255) | 0); return `rgba(${n.join()},${a})`; };
// moods: open, shut, happy, fierce, hurt
const faceC = {}, faceTex = (o, mood) => faceC[o.id + mood] || (faceC[o.id + mood] = (() => {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), ink = css(o.hair, .22), soft = o.lash ? 1.1 : 1, tall = mood === 'fierce' ? .8 : 1; x.lineCap = x.lineJoin = 'round';
  const path = (...p) => { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 6) x.bezierCurveTo(...p.slice(i, i + 6)); };
  [-1, 1].forEach(s => {
    x.save(); x.translate(256 + s * 101, 232); x.scale(s * soft, soft);
    const bl = x.createRadialGradient(6, 92, 4, 6, 92, 46); bl.addColorStop(0, `rgba(235,95,85,${mood === 'happy' ? .42 : .2})`); bl.addColorStop(1, 'rgba(235,95,85,0)'); x.fillStyle = bl; x.fillRect(-50, 40, 110, 100);
    if (mood === 'shut' || mood === 'hurt' || mood === 'happy') { x.strokeStyle = ink; x.lineWidth = 9; if (mood === 'happy') path(-42, 14, -26, -26, 22, -30, 48, 10); else if (mood === 'hurt') path(-34, -14, -10, 4, 20, 8, 46, 2); else path(-42, 0, -20, 24, 24, 24, 50, 0); x.stroke(); x.lineWidth = 5; path(48, 8, 54, 8, 58, 6, 62, 0); x.stroke(); }
    else {
      x.save(); x.scale(1, tall); path(-43, 10, -36, -30, -8, -46, 14, -44, 38, -42, 52, -20, 50, 4, 46, 28, 28, 38, 6, 38, -18, 38, -36, 30, -43, 10); x.closePath(); x.save(); x.clip();
      const w = x.createLinearGradient(0, -46, 0, 20); w.addColorStop(0, '#b9bccb'); w.addColorStop(.6, '#fdfaf6'); x.fillStyle = w; x.fillRect(-60, -60, 130, 120);
      const g = x.createLinearGradient(0, -40, 0, 38); g.addColorStop(0, css(o.eye, .28)); g.addColorStop(.45, css(o.eye, .85)); g.addColorStop(1, css(o.eye, 1.75)); x.fillStyle = g; x.beginPath(); x.ellipse(3, -2, 28, 39, 0, 0, 7); x.fill(); x.strokeStyle = css(o.eye, .25); x.lineWidth = 5; x.stroke();
      x.fillStyle = css(o.eye, .13); x.beginPath(); x.ellipse(3, -3, 11, 17, 0, 0, 7); x.fill(); x.strokeStyle = css(o.eye, 2.1, .7); x.lineWidth = 4; x.beginPath(); x.ellipse(3, -2, 19, 29, 0, .5, 2.6); x.stroke();
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(3 - 10 * s, -20, 9, 11, .3, 0, 7); x.fill(); x.beginPath(); x.ellipse(3 + 11 * s, 15, 4.5, 6, 0, 0, 7); x.fill(); x.restore();
      x.fillStyle = ink; path(-46, 14, -40, -34, -10, -56, 16, -54, 42, -51, 56, -30, 66, -22, 58, -14, 54, -8, 51, 4, 48, -20, 36, -36, 14, -38, -8, -39, -32, -26, -46, 14); x.fill(); // upper lash
      x.strokeStyle = ink; x.lineWidth = 3.5; path(46, 22, 38, 34, 26, 39, 10, 40); x.stroke(); x.lineWidth = 2.5; x.globalAlpha = .55; path(-30, -52, -8, -68, 24, -68, 48, -50); x.stroke(); x.globalAlpha = 1; if (o.lash) { x.lineWidth = 5; path(56, -28, 62, -32, 66, -36, 70, -44); x.stroke(); path(60, -20, 66, -20, 72, -24, 78, -30); x.stroke(); } x.restore();
    }
    const b = mood === 'fierce' ? [26, -14] : mood === 'hurt' ? [-12, 8] : mood === 'happy' ? [-6, -10] : [6, -4]; x.fillStyle = css(o.hair, .5); const by = -84; path(-44, by + b[0], -20, by - 12 + b[0] * .4, 20, by - 18 + b[1], 58, by + 4 + b[1], 22, by - 4 + b[1], -14, by + 4 + b[0] * .5, -42, by + 13 + b[0], -47, by + 10 + b[0], -47, by + 4 + b[0], -44, by + b[0]); x.fill(); x.restore();
  });
  const line = css(o.skin, .42); x.strokeStyle = line; x.lineWidth = 3; x.globalAlpha = .55; path(252, 358, 255, 362, 259, 362, 262, 359); x.stroke(); x.globalAlpha = 1; // nose
  x.lineWidth = 4; if (mood === 'happy') { x.fillStyle = '#7c2c2e'; path(226, 402, 242, 408, 270, 408, 286, 402, 282, 432, 230, 432, 226, 402); x.fill(); x.stroke(); x.fillStyle = '#e88a86'; x.beginPath(); x.ellipse(256, 423, 14, 6, 0, 0, 7); x.fill(); }
  else if (mood === 'fierce') { x.fillStyle = '#fff'; path(234, 406, 246, 400, 268, 400, 280, 405, 276, 420, 240, 420, 234, 406); x.fill(); x.stroke(); } else if (mood === 'hurt') { path(236, 414, 246, 404, 264, 404, 276, 416); x.stroke(); } else { path(234, 408, 246, 414, 264, 414, 279, 406); x.stroke(); x.globalAlpha = .35; path(248, 424, 252, 426, 260, 426, 264, 424); x.stroke(); x.globalAlpha = 1; }
  const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
})());
const inkM = c => { const m = new T.MeshBasicMaterial({ color: c, side: T.BackSide }); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float od = -(modelViewMatrix * vec4(position, 1.)).z; transformed += normalize(normal) * clamp(od * .0011, .0014, .011);'); }; return m; };
// People: a jointed body with smooth-blended poses. pose(speed, dt, action) drives everything.
function makeFolk(o) {
  const drawKitSword = o.cityFighter && !o.weapon && !!o.kit?.sword;
  if (drawKitSword) o = { ...o, weapon: 'sword', glow: o.glow ?? o.kit.gem ?? 0x9fd0ff };

  const SK = FOLK && o.id !== 'hero', far = SK && sculpt.light, OWN = /^(hips|torso|ears|(arm|fore|thigh|shin|foot)[LR])$/; // SK: body and head come from folk.js, so the parts in OWN are not built
  const g = new T.Group(), b = group(g), mats = [], K = 'folk' + o.id, J = {}, tint = (c, k) => new T.Color(c).multiplyScalar(k).getHex(), keep = m => { mats.push(m); return m; };
  const vc = keep(SK ? FOLK.cloth(T) : S_M(0xffffff, { vertexColors: true, side: T.DoubleSide, up: true, sc: 6.5, st: .2, bp: 0, gl: [40, .04], rim: .42, fill: .1, toon: true }));
  const inkMat = SK ? FOLK.line(T) : inkM(0x1c1216), ink = m => { const q = new T.Mesh(m.geometry, inkMat); m.add(q); return m; };
  const part = (p, k, f, def = 'cloth', sx = 1, sz = sx) => SK && OWN.test(k) ? null : ink(add(p, sculpt(K + k, f, def), vc, 0, 0, 0, sx, 1, sz));
  const jt = (n, p, x, y, z) => { const q = group(p, x, y, z); q.rotation.order = 'YXZ'; q.t = [0, 0, 0]; J[n] = q; return q; };
  const wd = o.wide || 1, coat = o.coat, hi = tint(coat, 1.25), lea = o.leather || 0x5a3a2a, leh = tint(lea, 1.4), brass = 0xc79a4a, sk = o.skin, sh = new T.Color(sk).multiply(new T.Color(1, .8, .74)).getHex(), hr = o.hair, hh = tint(hr, 1.16), hd0 = tint(hr, .6);
  // Skip hidden NPC hierarchies during the scene's automatic matrix walk.
  // Explicit updates for attachment and pose queries still work.
  if(SK) g.updateMatrixWorld = updateActiveRig;
  const hp = jt('hp', b, 0, .9, 0); part(hp, 'hips', ({ loft }) => loft([[0, -.1, 0, .1, .09], [0, -.03, 0, .15 * wd, .115], [0, .06, 0, .148 * wd, .11], [0, .12, 0, .14 * wd, .105]], o.legs, o.legs, 18), 'cloth', .86);
  const sp = jt('sp', hp, 0, .1, 0);
  part(sp, 'torso', ({ loft, ell }) => {
    loft([[0, -.08, 0, .162 * wd, .124], [0, .03, 0, .138 * wd, .108], [0, .17, .008, .163 * wd, .124], [0, .28, .01, .184 * wd, .13], [0, .345, .002, .178 * wd, .112], [0, .39, -.004, .125 * wd, .092], [0, .425, -.005, .08, .078], [0, .44, -.005, .06, .06]], coat, hi, 26, 4);
    loft([[0, -.03, .121, .016, .006], [0, .1, .126, .016, .006], [0, .24, .143, .016, .006], [0, .36, .112, .016, .006]], o.trim, o.trim, 8);
    [-1, 1].forEach(q => { loft([[q * .03, .4, .09, .02, .008], [q * .062, .33, .128, .038, .008], [q * .03, .2, .143, .012, .006]], hi, o.trim, 8); for (let i = 0; i < 3; i++) ell(q * .036, .03 + i * .075, .131 + i * .006, .009, .009, .006, brass); });
    loft([[0, .39, 0, .098, .088], [0, .435, -.012, .086, .082], [0, .475, -.02, .094, .088]], hi, coat, 22);
    loft.tex = 'skin'; loft([[0, .4, 0, .046, .05], [0, .46, 0, .04, .042], [0, .55, .008, .042, .046]], sk, sh, 14); loft.tex = 'hide';
    loft([[0, -.075, 0, .17 * wd, .131], [0, -.05, 0, .173 * wd, .135], [0, -.022, 0, .166 * wd, .128]], lea, leh, 26); ell(0, -.048, .136, .03, .026, .01, brass); loft([[.1, -.05, .1, .035, .03], [.115, -.1, .11, .045, .035], [.11, -.15, .1, .036, .026]], leh, lea, 12);
    loft([[.135 * wd, .39, .03, .02, .008], [.075, .27, .138, .021, .008], [-.04, .1, .13, .021, .008], [-.125, -.03, .09, .02, .008]], lea, leh, 8, 4); ell(.03, .195, .148, .017, .02, .007, brass);
    if (o.apron) { loft.tex = 'cloth'; loft([[0, .3, .13, .09, .012], [0, .1, .14, .13, .014], [0, -.1, .15, .16, .014], [0, -.38, .17, .17, .008]], 0xd8c8a4, 0xc4b087, 14); }
  }, 'cloth', .93, .9);
  // coat tails: six panels that trail behind the legs
  const len = o.tails === undefined ? .44 : o.tails, tails = (SK ? [] : [.46, -.46, 1.5, -1.5, 2.6, -2.6]).map((a, i) => { const p = SK ? group(hp, Math.sin(a) * (.128 + .15 * (wd - 1)), .085, Math.cos(a) * (.104 + .12 * (wd - 1)) - .004) : group(hp, Math.sin(a) * .122 * wd, .055, Math.cos(a) * .09); p.rotation.y = a; const q = group(p); q.a = a; part(q, 'tail' + (i >> 1), ({ loft }) => { loft([[0, .01, 0, .074, .013], [0, -len * .3, .02, .09, .013], [0, -len * .7, .045, .1, .011], [0, -len, .05, .096, .008]], coat, o.id === 'hero' ? coat : o.lining || coat, 14, 4); loft([[0, -len * .955, .058, .098, .004], [0, -len * 1.0, .059, .098, .004]], o.trim, o.trim, 10); }); return q; });

  const hd = jt('hd', sp, 0, SK ? .47 : .478, 0), Y0 = .012; if (!SK) hd.scale.setScalar(1.14);
  const hg = group(hd, 0, Y0, 0); if (!SK) hg.scale.set(1.03, .955, 1); const warp = s => { s = s * 2 - 1; return Math.PI * s * (.45 + .55 * Math.abs(s)); };
  let mood = 'open', feel, headM = null; if (SK) { const m = keep(FOLK.skin(T, o, far)); headM = FOLK.head(T, o, far, m); feel = k => { if (k !== mood) { mood = k; FOLK.feel(T, o, k, far, m, headM); } }; } else {
  const sk0 = add(hg, skin3(K + 'skull', 88, 52, warp, t => t * .25, () => 0, sk), vc, 0, 0, 0, 1); ink(sk0);
  const faceM = new T.MeshLambertMaterial({ map: faceTex(o, 'open'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, emissive: 0xffffff, emissiveIntensity: .3 }); faceM.emissiveMap = faceM.map;
  add(hg, skin3('facepatch', 60, 48, t => (t * 2 - 1) * 1.2, t => .006 + t * .186, () => .0012, 0xffffff, true), faceM, 0, 0, 0, 1).castShadow = false; feel = k => { if (k !== mood) { mood = k; faceM.map = faceM.emissiveMap = faceTex(o, k); } }; }
  part(hg, 'ears', ({ loft, ell }) => { loft.tex = 'skin'; [-1, 1].forEach(q => { loft([[q * .078, .078, -.004, .006, .008], [q * .086, .098, -.012, .009, .016], [q * .092, .12, -.02, .008, .016], [q * .09, .134, -.022, .003, .006]], sk, sh, 10); }); });
  // hair: broad tapered clumps that grow from the scalp and fall around the skull
  if (!SK) part(hg, 'hair', ({ loft }) => {
    loft.tex = 'skin'; const W = [.55, 1, 1.05, .82, .46, .03], wild = o.id.length;
    if (SK) loft.tex = 'skin'; const strand = SK ? () => {} : (a, y, len, w, { out = .5, up = .1, g = .42, sw = 0, c1 = hd0, c2 = hh } = {}) => {
      let p = headPt(a, y, .001), d = [Math.sin(a) * out + Math.cos(a) * sw, up, Math.cos(a) * out - Math.sin(a) * sw]; const pts = [];
      for (let k = 0; k < 6; k++) { pts.push([p[0], p[1], p[2], w * W[k], w * W[k] * .4]); const l = Math.hypot(...d) || 1; p = p.map((v, i) => v + d[i] / l * len / 5); d = [d[0] * .82, d[1] - g, d[2] * .82]; if (p[1] > .0 && p[1] < .245) { const az = Math.atan2(p[0], p[2] + .01), s = headPt(az, p[1], .0075 + w * .18), r = Math.hypot(p[0], p[2] + .01), R = Math.hypot(s[0], s[2] + .01); if (r < R) { p[0] *= R / r; p[2] = (p[2] + .01) * R / r - .01; } } }
      loft.ax = [Math.cos(a), 0, -Math.sin(a)]; loft(pts, c1, c2, 8, 3, true); loft.ax = null;
    };
    const st = o.style || 'tousle', short = st === 'short', long = st === 'bob' ? .2 : st === 'tail' ? .13 : 0, jig = i => ((i * 7919) % 13) / 13 - .5;
    // fringe, parted off-centre, stopping above the eyes
    const FR = short ? [[-.95, .07], [-.62, .066], [-.3, .062], [.02, .06], [.34, .062], [.66, .066], [.96, .07]] : st === 'tousle' ? [[-1.12, .165], [-.8, .125], [-.46, .098], [-.1, .118], [.2, .084], [.56, .108], [.9, .13], [1.14, .165]] : [[-1.12, .15], [-.88, .118], [-.62, .1], [-.36, .092], [-.13, .112], [.1, .088], [.36, .094], [.62, .102], [.86, .116], [1.1, .148]];
    FR.forEach(([a, l], i) => { strand(a * .92, .214, l, short ? .019 : st === 'tousle' ? .026 + (i % 3) * .004 : .0215, { out: .85, up: short ? .5 : .28, g: short ? .3 : .44, sw: st === 'tousle' ? .34 : st === 'bun' ? a * .8 : -.22 }); if (!short) strand(a * .8 + .08, .226, l * .82, .017, { out: .8, up: .4, g: .42, sw: .2, c1: hr }); });
    [-1, 1].forEach(q => { strand(q * 1.32, .185, short ? .07 : .17 + long * .6, .019, { out: .4, up: 0, g: .5 }); strand(q * 1.55, .17, short ? .075 : .15 + long * .7, .02, { out: .4, up: 0, g: .5 }); });
    // back and crown
    const rows = short ? [[.05, 8, .06], [.1, 9, .07], [.15, 9, .075], [.19, 8, .08], [.225, 7, .075]] : st === 'bob' ? [[.09, 11, .15], [.14, 11, .19], [.185, 10, .23], [.22, 8, .25]] : st === 'tousle' ? [[.075, 6, .085], [.13, 7, .13], [.18, 7, .185], [.222, 6, .19]] : [[.06, 9, .07], [.11, 10, .09], [.16, 10, .11], [.21, 8, .12]];
    rows.forEach(([y, n, l], r) => { for (let i = 0; i < n; i++) { const a = Math.PI + ((i + (r % 2) * .5) / (n - .5) * 2 - 1) * 1.55, j = jig(i + r * 5 + wild); strand(a + j * .16, y + j * .018, l * (1 + j * .5), short ? .025 : st === 'tousle' ? .034 + j * .012 : .029 + j * .008, st === 'tousle' ? { out: .5 + j * .35, up: r > 1 ? .14 : -.12, g: .4 + j * .14, sw: .22 + j * .8 } : short ? { out: .7, up: .25, g: .25, sw: j * .5 } : { out: .42, up: r > 2 ? .15 : 0, g: .55, sw: j * .14 }); } });
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + wild, j = jig(i + 3); strand(a, .236, st === 'tousle' ? .13 + j * .05 : short ? .07 : .1, st === 'tousle' ? .03 : .025, { out: .95, up: .32, g: st === 'tousle' ? .36 : .4, sw: .2 + j * .8, c1: hr }); }
    if (st === 'tousle') { strand(.35, .24, .1, .012, { out: .35, up: 1.2, g: .34, sw: .5, c1: hr }); if (o.braid) { for (let i = 0; i < 9; i++) { const y = .15 - i * .019; loft([[-.098 - (i % 2 ? .004 : -.004), y + .012, .034, .004, .004], [-.098 + (i % 2 ? .005 : -.005), y, .036, .0095, .008], [-.098 - (i % 2 ? .004 : -.004), y - .012, .034, .004, .004]], hh, hr, 8); } loft([[-.098, -.02, .034, .009, .009], [-.098, -.034, .034, .009, .009]], brass, brass, 10); loft([[-.098, -.034, .034, .007, .006], [-.098, -.052, .034, .009, .006], [-.098, -.078, .034, .001, .001]], hh, hr, 8); } }
    if (st === 'bun') { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; loft([[Math.cos(a) * .012, .232 + Math.sin(a) * .012, -.075, .01, .01], [Math.cos(a) * .046, .24 + Math.sin(a) * .046, -.1, .02, .018], [Math.cos(a + .7) * .034, .24 + Math.sin(a + .7) * .034, -.142, .018, .014], [Math.cos(a + 1.2) * .004, .24, -.152, .006, .005]], hh, hd0, 8); } loft([[-.05, .235, -.09, .005, .005], [.075, .285, -.115, .004, .004], [.11, .3, -.122, .009, .009]], o.trim, o.trim, 8); }
    if (o.beard && !SK) for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const t = i / 8 * 2 - 1, a = t * (1.25 - r * .22), p = headPt(a, .028 - r * .008 + Math.abs(t) * .05, .001), l = (.075 + (1 - Math.abs(t)) * .06) * (1 - r * .12); loft.ax = [Math.cos(a), 0, -Math.sin(a)]; loft([[p[0], p[1], p[2], .013, .006], [p[0] * 1.03, p[1] - l * .4, p[2] + .012, .019, .009], [p[0] * .8, p[1] - l, p[2] + .004, .002, .002]], hd0, hh, 8, 3, true); loft.ax = null; }
  });
  if (!SK) ink(add(hg, skin3(K + 'scalp', 60, 16, warp, (t, a) => { const h = lerp(.03, .2, smooth((Math.cos(a) + .55) / 1.35)); return lerp(h, .25, t); }, t => .0035 + Math.sin(t * Math.PI) * .004, hr), vc, 0, 0, 0, 1));
  const pony = []; if (!SK && o.style === 'tail') { let p = group(hd, 0, .19, -.1); for (let i = 0; i < 5; i++) { part(p, 'pony' + i, ({ loft, ell }) => { const w = [.03, .046, .046, .036, .022, .003]; if (!i) ell(0, 0, .005, .034, .034, .02, o.trim); loft([[0, .015, 0, w[i], w[i]], [0, -.05, 0, (w[i] + w[i + 1]) / 2 + .003, (w[i] + w[i + 1]) / 2], [0, -.115, 0, w[i + 1], w[i + 1]]], hr, hh, 12); }, 'fur'); pony.push(p); p = group(p, 0, -.1, 0); } }
  const scarf = []; if (o.scarf) {
    part(sp, 'scarf', ({ loft }) => (SK ? [[.372, .106, .034], [.408, .092, .028]] : [[.405, .108, .036], [.45, .094, .032]]).forEach(([y, r, w], k) => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283 + k; p.push([Math.sin(a) * r, y + Math.sin(a * 2 + k) * .012 - Math.cos(a) * .012, Math.cos(a) * r * .95 - .003, w, w * .75]); } loft(p, tint(o.scarf, 1.12), o.scarf, 12, 2); }));
    [-1, 1].forEach(q => { let p = group(sp, q * .04 - .03, .42, -.1); for (let i = 0; i < 6; i++) { part(p, 'sc' + i, ({ loft }) => loft([[0, .02, 0, .052 + i * .004, .011], [0, -.05, 0, .056 + i * .004, .01], [0, -.118, 0, .056 + i * .005, i > 4 ? .003 : .01]], tint(o.scarf, 1.12), o.scarf, 12)); p.i = i; p.q = q; scarf.push(p); p = group(p, 0, -.1, 0); } });
  }
  const limbs = [-1, 1].map(q => {
    const n = q < 0 ? 'R' : 'L', a = SK ? jt('a' + n, sp, q * FOLK.shoulder(o), .362, -.012) : jt('a' + n, sp, q * .166 * wd, .325, 0), e = jt('e' + n, a, 0, SK ? -.262 : -.27, 0), l = jt('l' + n, hp, q * .088, SK ? 0 : -.01, 0), k = jt('k' + n, l, 0, SK ? -.41 : -.42, 0), f = jt('f' + n, k, 0, SK ? -.405 : -.4, 0); if (SK) jt('t' + n, f, 0, -.057, .1);
    part(a, 'arm' + n, ({ loft, ell }) => { loft([[0, .052, 0, .016, .02], [q * .004, .044, 0, .044 * wd, .048], [q * .008, .012, 0, .064 * wd, .068], [q * .004, -.08, 0, .057 * wd, .062], [0, -.2, 0, .048, .052], [0, -.285, 0, .046, .049]], hi, coat, 16, 4); if (o.pad && (o.pad > 1 || q > 0)) { loft.tex = 'hide'; [0, 1, 2].forEach(i => loft([[q * .012, .062 - i * .042, 0, .04 + i * .006, .05], [q * .02, .035 - i * .042, 0, .078 + i * .004, .086], [q * .024, -.01 - i * .042, 0, .084 + i * .003, .092], [q * .024, -.016 - i * .042, 0, .078, .086]], i % 2 ? lea : leh, lea, 18)); ell(q * .1, 0, 0, .012, .012, .012, brass); } }, 'cloth', .82);
    part(e, 'fore' + n, ({ loft, ell }) => { ell(0, 0, 0, .046, .046, .049, coat, hi); loft([[0, .01, 0, .045, .048], [0, -.08, 0, .046, .05], [0, -.15, 0, .043, .046]], hi, coat, 14); loft.tex = 'hide'; loft([[0, -.085, 0, .054, .058], [0, -.15, 0, .049, .052], [0, -.215, 0, .042, .044]], leh, lea, 16); [-.1, -.2].forEach(y => loft([[0, y - .008, 0, .053 + y * .02, .056 + y * .02], [0, y + .008, 0, .055 + y * .02, .058 + y * .02]], brass, brass, 16));
      loft.tex = 'skin'; ell(0, -.255, .004, .03, .04, .034, sk, sh); for (let i = 0; i < 4; i++) loft([[-.024 + i * .016, -.27, -.018, .0095, .0095], [-.026 + i * .0175, -.302, .004, .0095, .0095], [-.024 + i * .016, -.292, .036, .009, .009], [-.022 + i * .015, -.266, .042, .006, .006]], sk, sh, 8); loft([[-q * .026, -.238, .014, .012, .012], [-q * .032, -.262, .038, .011, .011], [-q * .014, -.278, .048, .007, .007]], sk, sh, 8); }, 'cloth', .84);
    part(l, 'thigh' + n, ({ loft }) => loft([[0, .06, 0, .06, .08], [0, .01, 0, .09 * wd, .105], [0, -.1, .004, .088 * wd, .1], [0, -.28, .002, .066, .074], [0, -.43, 0, .056, .062]], o.legs, tint(o.legs, 1.2), 18, 4), 'cloth', .84);
    part(k, 'shin' + n, ({ loft, ell }) => { ell(0, 0, .002, .056, .056, .06, o.legs); loft([[0, .02, 0, .054, .06], [0, -.1, -.012, .06, .068], [0, -.2, -.01, .054, .06]], o.legs, tint(o.legs, 1.2), 16); loft.tex = 'hide'; loft([[0, -.1, -.01, .071, .078], [0, -.14, -.01, .073, .08], [0, -.26, -.004, .054, .062], [0, -.36, 0, .05, .056], [0, -.42, 0, .052, .058]], leh, lea, 18, 4); [-.115, -.3].forEach(y => loft([[0, y - .012, -.008, .074 + (y < -.2 ? -.019 : 0), .082 + (y < -.2 ? -.018 : 0)], [0, y + .012, -.008, .076 + (y < -.2 ? -.019 : 0), .084 + (y < -.2 ? -.018 : 0)]], o.trim, brass, 18)); }, 'cloth', .85);
    part(f, 'foot' + n, ({ loft }) => { loft([[0, -.03, -.075, .035, .035], [0, -.02, -.02, .053, .058], [0, -.035, .07, .055, .042], [0, -.045, .15, .045, .028], [0, -.05, .178, .02, .014]], leh, lea, 16, 4); loft([[0, -.066, -.08, .038, .01], [0, -.068, .05, .058, .01], [0, -.066, .17, .034, .01]], 0x2a1c18, 0x2a1c18, 12); }, 'hide', .88, .95);
    return { a, e };
  });
  let skin = null; if (SK) { const geo = FOLK.body(T, o, far), sk1 = new T.Skeleton(FOLK.joints.map(n => J[n]), FOLK.rest(T, o)), mk = m => { const s = new T.SkinnedMesh(geo, m); s.bind(sk1, new T.Matrix4()); g.add(s); return s; }; skin = mk(vc); skin.castShadow = true; skin.receiveShadow = true; skin.line = mk(inkMat); headM.forEach(s => { s.bind(sk1, new T.Matrix4()); g.add(s); }); }
  const wp = SK ? jt('wp', limbs[0].e, .012, -.305, .004) : jt('wp', limbs[0].e, 0, -.272, .012), tw = group(wp); let tip = null, base = null;
  const stowedSword = [];
  if (o.kit && window.KIT) KIT.wear(o, { J, tint, part(...args) {
    const piece = part(...args);
    if (drawKitSword && piece && /^(kithip|kitback|kitgreat)$/.test(args[1])) {
      piece.userData.cityWeapon = true;
      stowedSword.push(piece);
    }
    return piece;
  } });

  if (o.weapon) {
    const flat = (k, pts, d) => G(k, () => { const s = new T.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p => p.length > 2 ? s.quadraticCurveTo(...p) : s.lineTo(...p)); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .007, bevelThickness: .011, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -d / 2); }), st = () => keep(steel());
    if (o.weapon === 'sword') {
      part(tw, 'hilt', ({ loft, ell }) => { for (let i = 0; i < 6; i++) loft([[0, .1 - i * .034, 0, .017, .017], [0, .083 - i * .034, 0, .02, .02], [0, .066 - i * .034, 0, .017, .017]], i % 2 ? lea : leh, lea, 10); ell(0, .125, 0, .028, .028, .028, brass); ell(0, .125, .02, .012, .012, .012, o.glow); loft([[-.15, -.15, 0, .012, .012], [-.09, -.118, 0, .018, .02], [0, -.112, 0, .026, .03], [.09, -.118, 0, .018, .02], [.15, -.15, 0, .012, .012]], brass, 0x8a6530, 12, 4); ell(0, -.12, .026, .016, .02, .01, o.glow); }, 'hide');
      add(tw, flat('sword', [[-.034, -.13], [-.044, -.24], [-.034, -.42], [-.037, -.95], [0, -1.16], [.037, -.95], [.034, -.42], [.044, -.24], [.034, -.13]], .006), st(), 0, 0, 0, 1); add(tw, rbox(), keep(M(o.glow, { emissive: o.glow, emissiveIntensity: .5 })), 0, -.52, 0, .012, .66, .034); base = group(tw, 0, -.2, 0); tip = group(tw, 0, -1.16, 0);
    } else if (o.weapon === 'hammer') {
      part(tw, 'haft', ({ loft, ell }) => { loft([[0, .34, 0, .02, .02], [0, -.8, 0, .023, .023]], 0x6b4a33, 0x8a6346, 12); for (let i = 0; i < 7; i++) loft([[0, .1 - i * .036, 0, .026, .026], [0, .075 - i * .036, 0, .029, .029]], lea, leh, 12); ell(0, .35, 0, .034, .034, .034, brass); [-.68, -.96].forEach(y => loft([[0, y - .02, 0, .04, .04], [0, y + .02, 0, .044, .044]], brass, 0x8a6530, 14)); }, 'fur');
      add(tw, rbox(), keep(steel(0x9aa3ad, .45)), 0, -.82, 0, .2, .2, .4); [-1, 1].forEach(z => add(tw, rbox(), keep(steel(brass, .35)), 0, -.82, z * .19, .225, .225, .07)); base = group(tw, 0, -.55, 0); tip = group(tw, 0, -.98, 0);
    } else {
      part(tw, 'pole', ({ loft, ell }) => { loft([[0, .84, 0, .012, .012], [0, .8, 0, .019, .019], [0, -1.02, 0, .019, .019]], 0x6b4a33, 0x8a6346, 12); for (let i = 0; i < 6; i++) loft([[0, .1 - i * .036, 0, .022, .022], [0, .075 - i * .036, 0, .025, .025]], lea, leh, 10); loft([[0, -.97, 0, .026, .026], [0, -1.02, 0, .034, .034], [0, -1.07, 0, .022, .022]], brass, brass, 14); loft.tex = 'cloth'; [-1, 1].forEach(q => loft([[q * .02, -.98, 0, .02, .006], [q * .05, -.86, .02, .026, .005], [q * .06, -.72, .03, .02, .003]], o.glow, o.glow, 8)); });
      add(tw, flat('spear', [[0, -1.02], [-.03, -1.08], [-.062, -1.2], [-.03, -1.3, 0, -1.5], [.03, -1.3, .062, -1.2], [.03, -1.08]], .006), st(), 0, 0, 0, 1); base = group(tw, 0, -.9, 0); tip = group(tw, 0, -1.5, 0);
    }
  }
  if (drawKitSword) {
    tw.traverse(piece => { piece.userData.cityWeapon = true; });
    if (o.kit.sword === 'great') tw.scale.set(1.45, 1.22, 1.12);
    tw.visible = false;
  }
  const sword = o.weapon !== 'spear' && o.weapon !== 'hammer', seed = o.id.length * 1.7 + o.id.charCodeAt(0); let ph = seed, wr = 0, cb = 0, idle = 0, lean = 0, fl = 0, stepS = 1, lx = 0, rr = 0;
  const pose = (spd, dt, act) => { // act: arm + k (attack), guard, roll, ko, air, land, flinch, cheer, wave, combat, look, turn
    act = act || {};
    if (drawKitSword) {
      tw.visible = !!act.drawWeapon;
      stowedSword.forEach(piece => { piece.visible = !tw.visible; });
    }
    const r = clamp(spd / 6, 0, 1), A = act.arm, set = (n, x, y = 0, z = 0) => { J[n].t[0] = x; J[n].t[1] = y; J[n].t[2] = z; }, L = lerp, fast = act.roll || act.air || act.ko;
    const free = !(A || act.guard || act.roll || act.ko || act.air || act.land || act.cheer), want = SK && window.RUN && free ? smooth((spd - 2.2) / 1.4) : 0; rr = dt ? rr + (want - rr) * Math.min(1, dt * (want > rr ? 6 : 14)) : want; // rr: how much of the recorded run (run.js) shows
    const step = SK && window.WALK, go = step && free ? smooth(spd / .55) : 0, vw = spd / (g.scale.y || 1); wr = dt ? wr + (go - wr) * Math.min(1, dt * (go > wr ? 9 : 12)) : go; // wr: how much of the walk (walk.js) shows; vw: speed for someone of full size
    ph += dt * L(step ? vw * Math.PI * 2 / WALK.step(o, vw) : 2 + spd * 1.75, spd * Math.PI * 2 / (window.RUN ? RUN.LEN : 3), rr); cb += ((act.combat || A || act.guard ? 1 : 0) - cb) * Math.min(1, dt * 6); idle = spd > .3 || A || act.guard || act.roll || act.wave || act.cheer || cb > .25 ? 0 : idle + dt;
    const s = Math.sin(ph), k = Math.cos(ph), br = Math.sin(time * 1.9 + seed), sw = Math.sin(time * .55 + seed), q = idle % 9 > 6.4 ? Math.sin((idle % 9 - 6.4) / 2.6 * Math.PI) : 0, wk = L(.55, 1, r);
    lean += (clamp((act.turn || 0) * .05, -.28, .28) * r - lean) * Math.min(1, dt * 8);
    set('hp', 0, -s * .13 * r - cb * .38 * (1 - r), sw * .03 * (1 - r)); set('sp', .03 + r * .24 + cb * .13 * (1 - r) + br * .014, s * .2 * r + cb * .22 * (1 - r), -sw * .025 * (1 - r)); set('hd', -r * .16 + br * .012 + q * .12, clamp(act.look || 0, -1.1, 1.1) * (1 - r * .4) + sw * .28 * (1 - r) * (1 - cb), -s * .03 * r);
    set('lR', L(.04 + cb * .42, -s * .92 * wk - .2 * r, r), 0, -.05 - cb * .07); set('kR', L(.06 + cb * .42, .22 + 1.45 * Math.max(0, k) * wk, r)); set('lL', L(-.04 - cb * .52, s * .92 * wk - .2 * r, r), 0, .05 + cb * .07); set('kL', L(.06 + cb * .6, .22 + 1.45 * Math.max(0, -k) * wk, r));
    if (sword) { set('aR', L(L(.04 + br * .02, -.5, cb), s * (SK ? .42 : .8) + (SK ? .02 : .15), r), L(0, .25, cb) * (1 - r), -.14 - br * .02); set('eR', L(L(-.3, -.95, cb), SK ? -.72 : -1.15, r)); set('wp', L(L(-.75, -.8, cb), SK ? -.72 - s * .2 : 1.5, r)); }
    else if (o.weapon === 'hammer') { set('aR', L(L(-.15, -.55, cb), s * .55 + .1, r), .1, -.14); set('eR', L(L(-1.75, -1.35, cb), -1.7, r)); set('wp', L(L(-1.5, -.9, cb), -1.5, r)); }
    else { set('aR', L(L(.05, -.45, cb), s * .45, r), 0, -.18); set('eR', L(L(-1.05, -.85, cb), -1, r)); set('wp', L(L(-2.14, -.4, cb), -.85, r)); }
    set('aL', L(L(.04 - br * .02, -.45, cb), -s * .85 + .1, r), L(0, -.35, cb) * (1 - r), .14 + br * .02 + cb * .1); set('eL', L(L(-.22, -1, cb), -1.35, r)); if (q) { sword ? (set('aR', -.75 * q, .5 * q, -.14), set('eR', -.3 - 1.1 * q), set('aL', -.7 * q, -.4 * q, .14), set('eL', -.2 - 1.2 * q)) : 0; }
    tw.rotation.x = o.weapon === 'spear' && q ? smooth((idle % 9 - 6.4) / 2.6) * Math.PI * 4 : 0;
    const W = step && wr > .001 ? WALK.folk(o, vw, ph / Math.PI / 2) : null; if (step) { set('tR', W ? W[29] * wr * (1 - rr) : 0); set('tL', W ? W[30] * wr * (1 - rr) : 0); } if (W) {
      const mx = (n, i, one, u = wr) => { const t = J[n].t; for (let q = 0; q < 3; q++) t[q] = L(t[q], one && q ? 0 : W[i + q], u); }, busy = wr * (1 - cb * .6); mx('hp', 0); mx('sp', 3); J.sp.t[0] += cb * .10 * wr; mx('hd', 6); J.hd.t[1] += clamp(act.look || 0, -1.1, 1.1) * .9 * wr; mx('aL', 13, 0, busy); mx('eL', 16, 1, busy); mx('lR', 17); mx('kR', 20, 1); mx('lL', 21); mx('kL', 24, 1);
      if (!o.weapon) { mx('aR', 9, 0, busy); mx('eR', 12, 1, busy); } else { J.aR.t[0] = L(J.aR.t[0], (sword ? .02 : o.weapon === 'hammer' ? -.15 : .05) - cb * .45 + W[9] * (sword ? .5 : .22), wr); if (sword) J.eR.t[0] = L(J.eR.t[0], -.34 - cb * .6 + (W[12] + .4) * .4, wr); } } // a weapon hand swings less
    const R = rr > .001 ? RUN.at(RUN.folk, ph / Math.PI / 2) : null; if (R) {
      const mx = (n, i, one) => { const t = J[n].t; for (let q = 0; q < 3; q++) t[q] = L(t[q], one && q ? 0 : R[i + q], rr); }; mx('hp', 0); mx('sp', 3); mx('hd', 6); J.hd.t[1] += clamp(act.look || 0, -1.1, 1.1) * .6 * rr; mx('aL', 13); mx('eL', 16, 1); mx('lR', 17); mx('kR', 20, 1); mx('lL', 21); mx('kL', 24, 1);
      if (!o.weapon || sword) { mx('aR', 9); mx('eR', 12, 1); if (sword) J.wp.t[0] = L(J.wp.t[0], -1.75 + .35 * clamp(-R[9] - R[12] - .9, 0, 1), rr), J.wp.t[2] = L(J.wp.t[2], -.55, rr); }
      else { const spear = o.weapon === 'spear', t = J.aR.t; t[0] = L(t[0], .12 + (R[9] - .3) * .45, rr); t[1] = L(t[1], -R[1] - R[4] - .16, rr); J.wp.t[0] = L(J.wp.t[0], -(spear ? 1.72 : 2.45) - R[0] - R[3] - t[0] - J.eR.t[0], rr); } }
    if (act.wave) { set('aR', .04, 0, -.14); set('aL', -2.5, 0, .5); set('eL', -.5, 0, Math.sin(time * 9) * .5); }
    if (act.cheer) { const j = Math.abs(Math.sin(time * 6)); set('aR', -2.9, 0, -.2); set('eR', -.15); set('wp', 0); set('aL', -2.3, 0, .5); set('eL', -1.2); set('sp', -.15); set('hd', -.25); set('kR', .5 - j * .4); set('kL', .5 - j * .4); set('lR', -.25 + j * .2); set('lL', -.25 + j * .2); }
    if (act.guard) { set('aR', -1.3, .75, 0); set('eR', -.75); set('wp', -.4, 0, 1.3); set('aL', -1.2, -.5, 0); set('eL', -.9); set('sp', .16, -.1); }
    if (A) { // whole-body swing: weight drops onto the front leg as the blade comes through
      const h = act.k, c1 = clamp(h, 0, 1), f = act.alt ? 'R' : 'L', bk = act.alt ? 'L' : 'R', w = L(.35, 1, c1); set('aR', A[0], A[1], 0); set('eR', L(-.75, -.05, c1)); set('wp', -A[3]); set('hp', 0, A[2] * .45, 0); set('sp', L(-.06, .26, c1) + (act.dash ? .3 : 0), A[2] * .6, -A[2] * .06); set('hd', -.1, -A[2] * .8, 0);
      set('aL', L(-1, .55, c1), 0, .5); set('eL', L(-1.3, -.7, c1)); set('l' + f, -.95 * w, 0, 0); set('k' + f, .95 * w); set('l' + bk, .62 * w, 0, 0); set('k' + bk, .4 * w); }
    if (act.air) { set('lR', -1.3 * act.air); set('kR', 1.9 * act.air); set('lL', -.4 * act.air); set('kL', 1.3 * act.air); } if (act.land) { set('lL', -1.45); set('kL', 1.75); set('lR', .1); set('kR', 1.9); set('sp', .6, 0); set('hd', -.45); }
    if (act.roll) { ['lR', 'lL'].forEach(n => set(n, -1.9)); ['kR', 'kL'].forEach(n => set(n, 2.1)); set('sp', .85); set('hd', .5); set('aR', -.9, .3); set('aL', -1.1, -.3); set('eR', -1.5); set('eL', -1.7); }
    if (act.do && !A && r < .1) act.do(set, time + seed); if (act.up && !A) act.up(set, time + seed); // a habit or a mood, from souls.js. up: arms that are full, also while walking (life.js)
    if (act.flinch) { const f = act.flinch; J.sp.t[0] -= .55 * f; J.hd.t[0] -= .3 * f; J.aL.t[2] += .7 * f; J.aR.t[2] -= .5 * f; J.kR.t[0] += .3 * f; J.kL.t[0] += .4 * f; }
    if (act.ko) { set('aR', -.3, 0, -1); set('aL', -.5, 0, 1.1); set('lR', -.1, 0, -.15); set('lL', -.4, 0, .15); set('kL', .7); set('kR', .1); set('hd', .15, .4); }
    const e = dt ? 1 - Math.exp(-(A ? 42 : fast ? 26 : L(15, 75, Math.max(rr * rr, wr * wr))) * dt) : 1; for (const n in J) if (n[0] !== 'f') { const j = J[n], t = j.t; j.rotation.x += (t[0] - j.rotation.x) * e; j.rotation.y += (t[1] - j.rotation.y) * e; j.rotation.z += (t[2] - j.rotation.z) * e; }
    const leg = n => { const a = J['l' + n].rotation.x, z = a + J['k' + n].rotation.x; J['f' + n].rotation.x = L(L(L(-z, clamp(-z * .55, -.6, .5), r), W ? W[n === 'R' ? 25 : 26] : 0, wr), R ? R[n === 'R' ? 25 : 26] : 0, rr); return SK ? .41 * Math.cos(a) + .405 * Math.cos(z) + .085 : .42 * Math.cos(a) + .4 * Math.cos(z) + .08; }; // plant the lower foot on the ground
    const dn = Math.max(leg('R'), leg('L')) - (SK ? .9 : .89), jump = act.cheer ? Math.abs(Math.sin(time * 6)) * .16 : 0; b.rotation.set(0, 0, -lean); b.position.set(W ? W[28] * wr * (1 - rr) : 0, L(L(dn + Math.abs(k) * .07 * r, W ? W[27] : 0, wr), R ? R[27] : 0, rr) + jump + (act.lift || 0), 0);
    if (act.treeRest) b.rotation.x = -.23;
    if (act.grassRest) b.position.y = 0;
    if (act.roll) { const a = (act.back ? -1 : 1) * smooth(act.roll) * Math.PI * 2, y = .5; b.rotation.x = a; b.position.y = y - y * Math.cos(a) - .12 * Math.sin(act.roll * Math.PI); b.position.z = -y * Math.sin(a); }
    if (act.ko) { const f = act.ko * act.ko; b.rotation.x = -1.5 * f; b.position.y = .13 * f; b.position.z = -.3 * f; }
    const bk2 = (time + seed) % 3.9 < .12 || ((time + seed) % 11.7 > 4.2 && (time + seed) % 11.7 < 4.32); feel(act.sleeping ? 'shut' : act.ko || (act.flinch > .25) ? 'hurt' : act.cheer || act.wave ? 'happy' : A || act.guard ? 'fierce' : bk2 ? 'shut' : 'open');
    fl += ((r + (A ? .5 : 0)) - fl) * Math.min(1, dt * 7); const tr = J.lR.rotation.x, tl = J.lL.rotation.x;
    tails.forEach((p, i) => { const c2 = Math.cos(p.a), own = p.a < 0 ? tr : tl, flap = Math.sin(time * 11 + i * 1.7) * .07 * fl, tg = c2 > .3 ? Math.min(-.05, own * .85) : c2 > -.3 ? -.12 - fl * .16 + flap : -.09 - fl * .72 - Math.max(0, own) * .6 + flap * 1.6; p.rotation.x += (tg - p.rotation.x) * Math.min(1, dt * 14 + (dt ? 0 : 1)); });
    scarf.forEach(p => { const i = p.i; p.rotation.x = (i ? .07 : .14) + fl * (i ? .1 : .95) + Math.sin(time * 5.5 - i * .9 + p.q) * (.04 + fl * .15); p.rotation.z = Math.sin(time * 3.1 - i * .7 + p.q * 2) * (.05 + fl * .08) + (i ? 0 : p.q * .12); }); pony.forEach((p, i) => { p.rotation.x = (i ? .03 : .22) + fl * (i ? .08 : .4) + Math.sin(ph - i * .7) * .14 * fl + Math.sin(time * 2 - i) * .025; p.rotation.z = Math.sin(ph * .5 - i * .6) * .16 * fl; });
    const ns = s > 0 ? 1 : -1, hit = ns !== stepS && r > .5 && !A; stepS = ns; return hit;
  };
  return o.id === 'hero' && window.makeHero && window.HERO_DATA ? wearHero({ g, b }) : { g, b, pose, tip, base, mats, skin, markerHead: hd };
}
// The main character (hero.js) has his own body and plays his own moves; the jointed body above is only the fallback when his files are missing.
function wearHero({ g, b }) {
  const h = makeHero(T, HERO_DATA); g.remove(b);
  h.gear('start'); h.tone(.8, .9); h.g.visible = false; h.ready.then(() => { h.g.visible = true; }); g.add(h.g);
  const me = { g, b: h.g, mats: h.mats, model: h, base: h.tips.start[0], tip: h.tips.start[1],
    gear(k) { const on = () => { h.gear(k); [me.base, me.tip] = h.tips[h.tier]; }; if (k !== 'full' || h.parts.t2) return on(); const s = document.createElement('script'); s.src = 'hero-armor.js'; s.onload = () => { h.armor(window.HERO_ARMOR); on(); }; document.head.append(s); }, // 'start' or 'full'; the armour is only downloaded when he first wears it
    pose(spd, dt, act) { act = act || {}; return h.drive({ time, x: g.position.x, z: g.position.z, yaw: g.rotation.y, spd, turn: act.turn || 0, look: act.look || 0, combat: act.combat, key: act.key, kt: act.t, spin: act.spin || 0, guard: act.guard, roll: act.roll, back: act.back, ko: act.ko, land: act.land, flinch: act.flinch || 0, hit: act.hit, cheer: act.cheer, sit: act.sit, wave: act.wave, parry: act.parry || 0 }, dt); } };
  return me;
}
const HERO = { id: 'hero', coat: 0x0f0d0c, trim: 0xc79a4a, hair: 0xb5552f, skin: 0xf0b48e, legs: 0x3a3f4c, scarf: 0xe4573d, eye: 0x2f9d92, leather: 0x4f3426, braid: 1, wide: .97, weapon: 'sword', glow: 0xe4573d, tails: .5, pad: 1 };

// Smooth sculpting: every form is a tube swept through rings [x, y, z, half-width, half-height], merged into one vertex-coloured mesh
const sculpt = (key, f, def = 'hide') => G('sc' + key, () => { // def: surface name, or a function from colour to surface name
  const pos = [], dk = [], col = [], idx = [], t = V(), X = V(), U = V(), A = V(), c = new T.Color(), c1 = new T.Color(), c2 = new T.Color();
  const loft = (pts, top, bot = top, seg = 12, sub = 3, along) => {
    if (sculpt.light) { seg = Math.max(5, Math.round(seg * .55)); sub = Math.max(1, sub >> 1); } // people in a crowd
    const kd = loft.tex || (typeof def === 'function' ? def(top) : def), dv = [0, 0, 0, 0]; if (kd === 'metal') dv[0] = .4; else if (kd === 'skin') dv[0] = .07; else dv[KIND[kd]] = kd === 'cloth' ? .6 : 1; const p0 = pos.length;
    const R2 = [], n = pts.length, at = i => pts[clamp(i, 0, n - 1)];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) R2.push([0, 1, 2, 3, 4].map(q => { const v = cat(at(i - 1)[q], at(i)[q], at(i + 1)[q], at(i + 2)[q], k / sub); return q > 2 ? Math.max(.001, v) : v; }));
    R2.push(pts[n - 1]); const N = R2.length, s0 = pos.length / 3; c1.set(top); c2.set(bot);
    R2.forEach((r, i) => {
      const a = R2[Math.max(0, i - 1)], b = R2[Math.min(N - 1, i + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (loft.ax) X.set(...loft.ax); else if (Math.abs(t.x) < .92) X.set(1, 0, 0); else X.set(0, 0, 1); X.addScaledVector(t, -X.dot(t)).normalize(); U.crossVectors(t, X);
      for (let j = 0; j < seg; j++) { const g = j / seg * Math.PI * 2, cs = Math.cos(g) * r[3], sn = Math.sin(g); A.set(r[0], r[1], r[2]).addScaledVector(X, cs).addScaledVector(U, sn * r[4]); pos.push(A.x, A.y, A.z); c.copy(c2).lerp(c1, along ? 1 - i / (N - 1) : smooth(sn * .75 + .62)); col.push(c.r, c.g, c.b); }
    });
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) { const a = s0 + i * seg + j, b = s0 + i * seg + (j + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
    [[0, 1], [N - 1, 0]].forEach(([i, flip]) => { const o = pos.length / 3, r = R2[i]; pos.push(r[0], r[1], r[2]); const q = (s0 + i * seg) * 3; col.push(col[q], col[q + 1], col[q + 2]); for (let j = 0; j < seg; j++) { const a = s0 + i * seg + j, b = s0 + i * seg + (j + 1) % seg; flip ? idx.push(o, b, a) : idx.push(o, a, b); } });
    for (let i = p0; i < pos.length; i += 3) dk.push(...dv);
  };
  const ell = (x, y, z, rx, ry, rz, c3, c4 = c3) => { const pts = []; for (let k = 0; k <= 9; k++) { const a = k / 9 * Math.PI; pts.push([x, y, z - Math.cos(a) * rz, Math.max(.0005, Math.sin(a) * rx), Math.max(.0005, Math.sin(a) * ry)]); } loft(pts, c3, c4, 14, 1); };
  // a tapered lock of fur that droops slightly towards its tip
  const lock = (x, y, z, dx, dy, dz, len, r, root, tip) => { const l = len / Math.hypot(dx, dy, dz); loft([[x, y, z, r * .8, r * .5], [x + dx * l * .35, y + dy * l * .35, z + dz * l * .35, r, r * .5], [x + dx * l * .72, y + dy * l * .7, z + dz * l * .72, r * .6, r * .3], [x + dx * l, y + dy * l - len * .12, z + dz * l, .002, .002]], root, tip, 6, 1, true); };
  f({ loft, ell, lock });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('dk', new T.Float32BufferAttribute(dk, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
});
function updateActiveRig(force) {
  if (this.visible || !this.parent) T.Object3D.prototype.updateMatrixWorld.call(this,force);
}
const makeFoe = (type, col, distant = false) => {
  if (type === 'knight') return window.KNIGHT.make();
  if (type === 'boar' && BOAR) return BOAR.make(new T.Group());
  const g = new T.Group(), b = group(g), mats = [], m = (c, o) => { const x = S_M(c, o); mats.push(x); return x; };
  const eyes = (p, y, z, w, s, c = 0x1d2a30) => [-w, w].forEach(x => add(p, ball(), new T.MeshBasicMaterial({ color: c }), x, y, z, s, s * 1.3, s * .6));
  let anim = () => {};
  const shade = k => new T.Color(col).multiplyScalar(k).getHex();
  const FURRY = type === 'boar' || type === 'wolf', hard = [0x33272a, 0xffefd2, 0x2a2730, 0xffffff, 0xd99a86, 0xb5605c], kindOf = c => FURRY ? (hard.includes(c) ? 'skin' : 'fur') : type === 'lizard' ? ([0x7a3f5e, 0x8f4d6e].includes(c) ? 'cloth' : [0x8a5c3e, 0xa87650, 0xe8c66a, 0x33272a].includes(c) ? 'hide' : 'scale') : [shade(1), shade(.65)].includes(c) ? 'cloth' : [0xf2ead6, 0xcbbd9f, 0xffffff].includes(c) ? 'metal' : 'hide';
  const vc = m(0xffffff, { vertexColors: true, side: T.DoubleSide, sc: FURRY ? 1.5 : type === 'lizard' ? 2 : 2.4, st: FURRY ? .85 : .75, bp: FURRY ? .02 : .014, gl: FURRY ? [12, .05] : [26, .14], rim: .3 }), K = type + col + (distant ? 'Far' : '');
  const part = (p, key, f, x = 0, y = 0, z = 0) => add(p, sculpt(K + key, f, kindOf), vc, x, y, z, 1);
  const glow = (p, c, x, y, z, a, b2, d) => add(p, ball(), m(c, { emissive: c, emissiveIntensity: .7 }), x, y, z, a, b2, d);
  // four jointed legs that trot in diagonal pairs; f = front, h = hind
  const quad = (w, y, zf, zb, kf, kh, fu, fl, hu, hl) => [[-w, zf], [w, zf], [-w, zb], [w, zb]].map(([x, z], i) => { const fr = i < 2, u = group(b, x, y, z); part(u, fr ? 'fu' : 'hu', fr ? fu : hu); const l = group(u, 0, fr ? kf[0] : kh[0], fr ? kf[1] : kh[1]); part(l, fr ? 'fl' : 'hl', fr ? fl : hl); return [u, l]; });
  const trot = (L, t, mv, w, sp, run = 0) => L.forEach(([u, l], i) => { const s = Math.sin(t * sp * (1 + run * .5) + (run > .3 ? (i < 2 ? i * .5 : Math.PI + i * .4) : i === 0 || i === 3 ? 0 : Math.PI)) * mv * (1 + run * .5); u.rotation.x = s * .55 + (i < 2 ? -w * .3 : w * .3); l.rotation.x = (i < 2 ? 1 : -1) * Math.max(0, -s) * .6 + (i < 2 ? w * .25 : -w * .15); });
  const blade = (key, pts, depth) => G(key, () => { const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) pts[i].length > 2 ? s.quadraticCurveTo(...pts[i]) : s.lineTo(...pts[i]); return new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .025, bevelThickness: .02, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -depth / 2); });
  const steelM = () => { const x = steel(0xd3dde3, .38); mats.push(x); return x; };
  if (type === 'boar') { // boar: heavy shoulders, low head, bristled back, tusks
    const top = shade(.8), low = shade(1.25), dk = 0x33272a, horn = 0xffefd2;
    part(b, 'body', ({ loft, lock }) => {
      loft([[0, 1.02, -1.2, .1, .14], [0, 1.04, -1.05, .33, .37], [0, 1.03, -.65, .47, .5], [0, 1.04, -.15, .5, .52], [0, 1.2, .32, .55, .66], [0, 1.2, .68, .44, .55], [0, 1.12, .95, .3, .38]], top, low, 24, 4);
      for (let i = 0; i < 34; i++) { const t = i / 33, z = -1 + t * 1.75, y = 1.42 + Math.sin(t * 2.6 - .5) * .36, q = (i % 3 - 1); lock(q * .1, y - Math.abs(q) * .03, z, q * .55, 1, -.75, .15 + (i % 4) * .025, .05, top, shade(.55)); }
      for (let i = 0; i < 26; i++) { const q = i % 2 ? 1 : -1, t = (i >> 1) / 12; lock(q * (.5 - t * .06), .92 + Math.sin(t * 5) * .1, .62 - t * 1.4, q * .25, -1, -.5, .27, .075, top, low); }
    });
    const h = group(b, 0, 1.12, .8);
    part(h, 'head', ({ loft, lock, ell }) => {
      loft([[0, .05, -.22, .33, .4], [0, .04, .08, .35, .36], [0, -.06, .36, .27, .27], [0, -.17, .66, .175, .175], [0, -.22, .92, .15, .14], [0, -.225, 1, .15, .14]], top, low, 22, 4);
      loft([[0, -.24, .05, .2, .13], [0, -.32, .4, .15, .09], [0, -.35, .76, .1, .06], [0, -.33, .88, .05, .04]], low, low); ell(0, -.215, 1, .165, .15, .05, 0xd99a86);
      [-1, 1].forEach(q => {
        ell(q * .06, -.2, 1.045, .028, .042, .015, dk); ell(q * .215, .17, .27, .1, .05, .13, top);
        loft([[q * .24, .22, -.08, .05, .05], [q * .33, .4, -.12, .11, .045], [q * .39, .58, -.1, .075, .03], [q * .41, .7, -.05, .012, .01]], top, 0xd99a86);
        loft([[q * .12, -.3, .72, .05, .05], [q * .23, -.27, .84, .048, .048], [q * .3, -.13, .92, .036, .036], [q * .29, .06, .92, .008, .008]], horn, horn, 10);
        for (let i = 0; i < 9; i++) lock(q * (.31 - i * .012), .06 - i * .045, .02 + (i % 3) * .07, q * .5, -.75, -.6, .24, .06, top, low);
      });
    });
    [-1, 1].forEach(q => { glow(h, 0xffc34a, q * .25, .1, .3, .04, .045, .055); add(h, ball(), m(dk), q * .28, .1, .325, .016, .03, .025); });
    const tail = group(b, 0, 1.15, -1.14); part(tail, 'tail', ({ loft, lock }) => { loft([[0, .02, .05, .05, .05], [0, -.12, -.1, .035, .035], [0, -.34, -.12, .025, .025]], top); for (let i = 0; i < 6; i++) lock(0, -.3, -.12, Math.cos(i) * .4, -1, Math.sin(i) * .4, .16, .03, top, shade(.55)); });
    const hoof = (loft, y, z) => [-1, 1].forEach(q => loft([[q * .05, y + .1, z, .055, .075], [q * .052, y + .04, z + .02, .065, .095], [q * .055, y, z + .03, .068, .11]], dk, dk, 10));
    const L = quad(.33, .92, .42, -.72, [-.42, .02], [-.4, -.06],
      ({ loft, lock }) => { loft([[0, .28, 0, .02, .06], [0, .17, 0, .15, .21], [0, 0, 0, .19, .27], [0, -.24, .01, .14, .17], [0, -.44, .02, .1, .11]], top, low, 16); for (let i = 0; i < 9; i++) lock(Math.sin(i * .7) * .13, -.18, Math.cos(i * .7) * .15, Math.sin(i * .7) * .3, -1, Math.cos(i * .7) * .3 - .2, .24, .06, top, low); },
      ({ loft }) => { loft([[0, .05, 0, .1, .11], [0, -.12, 0, .078, .085], [0, -.32, .01, .07, .08], [0, -.42, .02, .09, .1]], top, shade(.6)); hoof(loft, -.49, .02); },
      ({ loft }) => loft([[0, .28, .04, .02, .06], [0, .17, .04, .13, .22], [0, 0, .02, .18, .3], [0, -.2, -.02, .14, .19], [0, -.42, -.06, .09, .1]], top, low, 16),
      ({ loft }) => { loft([[0, .04, 0, .09, .1], [0, -.14, -.02, .07, .08], [0, -.34, .04, .07, .075], [0, -.44, .06, .09, .1]], top, shade(.6)); hoof(loft, -.51, .06); });
    anim = (t, w, mv, x) => { // paws the ground, lowers its tusks, then gallops with its whole back rolling
      const run = x.ch ? 1 : 0, idle = Math.sin(t * .7) > .55 && !mv && !w ? 1 : 0; trot(L, t, run || mv, w, 10, run); if (w > .05) { const p = Math.sin(t * 15); L[0][0].rotation.x = -.35 + p * .5 * w; L[0][1].rotation.x = .3 + Math.max(0, p) * .7 * w; }
      b.position.z = -w * .4 + Math.sin(t * 40) * .02 * w; b.position.y = -w * .1 + Math.abs(Math.sin(t * 10)) * .06 * mv + run * Math.abs(Math.sin(t * 15)) * .16; b.rotation.x = w * .07 + run * Math.sin(t * 15) * .13; b.rotation.z = Math.sin(t * 10) * .035 * mv;
      h.rotation.x = .12 + w * .45 + Math.sin(t * 2) * .05 + idle * (.35 + Math.sin(t * 9) * .08) - x.rel * .75; h.rotation.y = Math.sin(t * .9) * .22 * (1 - w) * (1 - mv); h.rotation.z = Math.sin(t * 15) * .06 * w; tail.rotation.z = Math.sin(t * (7 + w * 14)) * .4; };
  } else if (type === 'wolf') { // lean wolf with a thick mane
    const top = shade(.85), low = shade(1.6), cu = [shade(1.2), shade(1.45)], pale = 0xf3e3c8, dk = 0x2a2730;
    part(b, 'body', ({ loft, lock }) => {
      loft([[0, 1.2, -1, .1, .13], [0, 1.2, -.86, .23, .27], [0, 1.2, -.55, .25, .3], [0, 1.22, -.15, .22, .25], [0, 1.16, .24, .29, .4], [0, 1.27, .52, .26, .35], [0, 1.48, .76, .19, .23], [0, 1.56, .9, .15, .17]], top, low, 22, 4);
      for (let r = 0; r < 5; r++) for (let i = 0; i < 16; i++) { const a = (i + r * .5) / 16 * 6.283, s = Math.sin(a), c = Math.cos(a), k = .19 + (4 - r) * .03; lock(s * k, 1.53 - (4 - r) * .075 + c * k * 1.12, .84 - (4 - r) * .1, s * .7, c * .5 - .45, -.75, .3 + (i % 3) * .05, .085, cu[(i + r) % 2], r < 2 ? top : shade(1.75)); }
      for (let i = 0; i < 16; i++) lock((i % 3 - 1) * .06, 1.47 - i * .005, .15 - i * .07, (i % 3 - 1) * .3, .45, -1, .2, .05, top, shade(1.15));
      for (let i = 0; i < 12; i++) lock((i % 2 ? 1 : -1) * .1, .98 - (i > 5 ? 0 : .12), .35 - i * .09, 0, -1, -.7, .18, .06, low, pale);
    });
    const h = group(b, 0, 1.6, .9);
    part(h, 'head', ({ loft, lock, ell }) => {
      loft([[0, -.02, -.18, .15, .17], [0, .04, .02, .2, .19], [0, .03, .18, .175, .155], [0, -.02, .31, .125, .115], [0, -.045, .45, .1, .09], [0, -.05, .56, .082, .074], [0, -.05, .6, .05, .05]], top, pale, 20, 4); ell(0, -.015, .605, .05, .042, .035, dk);
      [-1, 1].forEach(q => {
        loft([[q * .11, .15, -.02, .085, .04], [q * .14, .27, -.04, .075, .03], [q * .165, .4, -.04, .035, .018], [q * .17, .46, -.03, .006, .005]], top, cu[0], 12); loft([[q * .17, .15, .13, .02, .02], [q * .12, .118, .22, .034, .026], [q * .06, .07, .3, .02, .018]], top, top, 10);
        for (let i = 0; i < 8; i++) lock(q * .16, .03 - i * .025, .08 - (i % 3) * .05, q * .6, -.45, -.8, .2, .05, i % 2 ? pale : top, pale);
        loft([[q * .06, -.09, .5, .017, .017], [q * .062, -.15, .505, .013, .013], [q * .06, -.2, .495, .002, .002]], 0xffffff, 0xffffff, 8);
      });
    });
    [-1, 1].forEach(q => { glow(h, 0xb9ff7a, q * .125, .07, .235, .03, .022, .03); add(h, ball(), m(dk), q * .135, .07, .258, .01, .016, .01); });
    const jaw = group(h, 0, -.1, .2); part(jaw, 'jaw', ({ loft }) => { loft([[0, -.02, -.08, .1, .05], [0, -.03, .1, .08, .036], [0, -.02, .25, .062, .03], [0, 0, .33, .025, .015]], 0xb5605c, pale); [-1, 1].forEach(q => loft([[q * .042, 0, .26, .013, .013], [q * .044, .065, .265, .002, .002]], 0xffffff, 0xffffff, 8)); });
    const tail = group(b, 0, 1.27, -.95); part(tail, 'tail', ({ loft, lock }) => { loft([[0, 0, .08, .06, .06], [0, 0, -.18, .1, .1], [0, .01, -.45, .15, .15], [0, .04, -.7, .1, .1], [0, .08, -.92, .01, .01]], top, cu[0], 14, 4); for (let i = 0; i < 30; i++) { const a = i * 2.4, z = -.15 - (i / 30) * .55; lock(Math.sin(a) * .08, Math.cos(a) * .08, z, Math.sin(a) * .5, Math.cos(a) * .5, -1, .24, .055, i < 14 ? top : cu[i % 2], i < 14 ? cu[0] : pale); } });
    const paw = (loft, ell, y, z) => { loft([[0, y + .1, z - .03, .06, .07], [0, y + .05, z + .02, .08, .105], [0, y, z + .03, .08, .11]], pale, pale, 12); [-1, 0, 1].forEach(q => { ell(q * .048, y + .025, z + .13, .032, .03, .05, pale); ell(q * .048, y + .015, z + .185, .012, .012, .022, dk); }); };
    const L = quad(.2, 1.08, .34, -.72, [-.5, -.03], [-.48, -.1],
      ({ loft }) => loft([[0, .2, .02, .02, .04], [0, .12, .02, .09, .16], [0, -.02, .02, .13, .2], [0, -.26, -.01, .085, .11], [0, -.52, -.03, .06, .065]], top, top, 14),
      ({ loft, ell }) => { loft([[0, .04, 0, .06, .066], [0, -.2, .01, .048, .055], [0, -.42, .03, .048, .055], [0, -.5, .04, .06, .065]], shade(1.2), pale); paw(loft, ell, -.57, .05); },
      ({ loft }) => loft([[0, .22, .04, .02, .05], [0, .12, .04, .1, .19], [0, -.02, .05, .14, .25], [0, -.24, .02, .095, .16], [0, -.5, -.1, .055, .065]], top, top, 14),
      ({ loft, ell }) => { loft([[0, .05, 0, .058, .065], [0, -.12, -.09, .046, .055], [0, -.34, .0, .042, .05], [0, -.52, .06, .055, .06]], shade(1.2), pale); paw(loft, ell, -.59, .08); });
    anim = (t, w, mv, x) => { // coils down on its haunches, springs, snaps its jaws shut on landing
      const lp = x.ch ? Math.sin(x.ch * Math.PI) : 0, pant = Math.abs(Math.sin(t * 7)) * .12 * (1 - w); trot(L, t, mv, w * 1.7, 12, mv * .8);
      if (x.ch) L.forEach(([u, l], i) => { u.rotation.x = i < 2 ? -1.15 : 1.05; l.rotation.x = i < 2 ? .35 : -.25; });
      b.position.y = -w * .3 + Math.abs(Math.sin(t * 12)) * .1 * mv + lp * .75; b.position.z = -w * .45; b.rotation.x = (x.ch ? lerp(-.5, .35, x.ch) : w * .1) + Math.sin(t * 12) * .07 * mv; b.rotation.y = Math.sin(t * 24) * .03 * w;
      h.rotation.x = .1 - w * .25 + Math.sin(t * 2.3) * .05 + x.rel * .3; h.rotation.y = Math.sin(t * .8) * .35 * (1 - w) * (1 - mv); h.rotation.z = x.rel * Math.sin(t * 34) * .22; jaw.rotation.x = .08 + pant + w * .5 + (x.ch ? .6 : 0) - x.rel * .3; tail.rotation.set(-.4 + w * .75 - lp * .5, Math.sin(t * 5) * .35, 0); };
  } else if (type === 'lizard') { // lizard warrior with a square wooden shield and a cleaver
    const top = shade(.8), low = 0xf0dca0, cl = 0x7a3f5e, wd = 0x8a5c3e, dk = 0x33272a;
    const u = group(b, 0, .98, 0);
    part(u, 'torso', ({ loft, ell, lock }) => {
      loft([[0, -.18, 0, .17, .15], [0, 0, 0, .22, .19], [0, .22, .03, .21, .18], [0, .46, .05, .28, .22], [0, .62, .03, .23, .18], [0, .74, .02, .13, .14], [0, .92, .06, .1, .12], [0, 1.06, .1, .1, .12]], top, low, 20, 4);
      loft([[0, -.3, 0, .31, .27], [0, -.1, 0, .255, .22], [0, .05, .01, .235, .205], [0, .3, .035, .255, .215], [0, .48, .045, .29, .235], [0, .56, .04, .25, .2]], cl, 0x8f4d6e, 22, 4);
      loft([[0, -.04, 0, .262, .228], [0, .0, 0, .272, .238], [0, .05, 0, .262, .228]], wd, wd, 22); ell(0, 0, .235, .06, .05, .025, 0xe8c66a);
      loft([[-.25, .5, .1, .035, .02], [-.05, .3, .25, .04, .02], [.18, .06, .2, .035, .02]], wd, wd, 8);
      [-1, 1].forEach(q => { ell(q * .3, .55, .02, .14, .1, .14, wd, 0xa87650); ell(q * .3, .6, .02, .1, .08, .1, 0xa87650); });
    });
    const h = group(u, 0, 1.1, .1);
    part(h, 'head', ({ loft, ell }) => {
      loft([[0, -.04, -.16, .1, .12], [0, .05, -.03, .16, .15], [0, .05, .13, .155, .125], [0, .01, .3, .11, .085], [0, -.01, .45, .08, .058], [0, -.02, .52, .035, .03]], top, low, 18, 4);
      loft([[0, -.07, -.02, .12, .05], [0, -.075, .2, .1, .035], [0, -.07, .42, .06, .025], [0, -.06, .48, .02, .015]], low, low);
      [-1, 1].forEach(q => { ell(q * .12, .14, .1, .05, .035, .075, top); ell(q * .035, .035, .47, .01, .01, .012, dk); });
    });
    [-1, 1].forEach(q => { glow(h, 0xffd45a, q * .142, .095, .125, .024, .034, .036); add(h, ball(), m(dk), q * .162, .095, .137, .006, .028, .01); });
    const arm = q => { const a = group(u, q * .33, .52, .02); part(a, 'arm', ({ loft, ell }) => { loft([[0, .04, 0, .07, .08], [0, -.12, -.01, .085, .09], [0, -.27, -.02, .06, .062], [0, -.4, .03, .068, .07], [0, -.55, .08, .045, .045]], top, low, 14); loft([[0, -.34, .01, .078, .08], [0, -.44, .05, .075, .076], [0, -.52, .075, .062, .062]], wd, 0xa87650, 14); ell(0, -.61, .1, .06, .07, .065, top); [-1, 0, 1].forEach(k => ell(k * .035, -.655, .125, .02, .045, .03, low)); }); return a; }, aR = arm(-1), aL = arm(1);
    const wp = group(aR, 0, -.62, .1); part(wp, 'grip', ({ loft }) => { loft([[0, 0, -.14, .03, .03], [0, 0, .2, .03, .03]], dk); loft([[0, -.09, .2, .03, .03], [0, .1, .2, .03, .03]], 0xe8c66a); });
    add(wp, blade('cleaver', [[.2, -.05], [.7, -.06], [.98, -.02, 1.1, .24], [.96, .17, .9, .2], [.84, .12, .72, .15], [.2, .09]], .02), steelM(), 0, 0, 0, 1, 1, 1, 0, -Math.PI / 2);
    const sh = group(aL, .05, -.56, .2); add(sh, rbox(), m(0xa87650, { kind: 'fur', up: true, sc: 1.6 }), 0, 0, 0, .66, .82, .09); [-.2, 0, .2].forEach(x => add(sh, rbox(), m(0x8a5c3e, { kind: 'fur', up: true, sc: 1.6 }), x, 0, .035, .15, .76, .06)); [-.27, .27].forEach(y => add(sh, rbox(), m(0x5c4a48), 0, y, .06, .64, .08, .05)); add(sh, ball(), steelM(), 0, 0, .07, .11, .11, .07);
    const tl = []; let p = group(b, 0, .9, -.1); const tw = [.15, .115, .08, .045, .004]; for (let i = 0; i < 4; i++) { part(p, 'tail' + i, ({ loft, lock }) => { loft([[0, 0, .06, tw[i], tw[i]], [0, 0, -.12, lerp(tw[i], tw[i + 1], .35), lerp(tw[i], tw[i + 1], .35)], [0, 0, -.36, tw[i + 1], tw[i + 1]]], top, low, 16); }); tl.push(p); p = group(p, 0, 0, -.33); }
    const L = [-.15, .15].map(x => { const l = group(b, x, .9, 0); part(l, 'leg', ({ loft, ell }) => { loft([[0, .08, 0, .1, .13], [0, -.12, .04, .125, .15], [0, -.36, .1, .08, .09], [0, -.54, -.02, .065, .075], [0, -.7, -.1, .045, .05], [0, -.83, -.02, .055, .05]], top, low, 14, 4); loft([[0, -.42, .06, .088, .095], [0, -.52, -.005, .082, .09], [0, -.64, -.07, .062, .068]], wd, 0xa87650, 14); ell(0, -.85, .04, .08, .045, .13, top); [-1, 0, 1].forEach(k => { ell(k * .06, -.865, .16, .03, .03, .07, top); loft([[k * .065, -.865, .21, .017, .017], [k * .07, -.89, .28, .002, .002]], low, low, 8); }); }); return l; });
    anim = (t, w, mv, x) => { // circles behind the shield, winds up over the shoulder, cuts through with the hips
      const s = Math.sin(t * 9) * mv, q = x.rel, br = Math.sin(t * 2.2) * .03, st = Math.max(w, q); L[0].rotation.x = s * .6 + st * .35; L[1].rotation.x = -s * .6 - st * .45; b.position.y = Math.abs(Math.cos(t * 9)) * .06 * mv - st * .07; b.position.z = -w * .18 + q * .5; b.rotation.y = Math.sin(t * 9) * .06 * mv;
      u.rotation.set(.1 + br - w * .16 + q * .42, w * -.75 + q * .8, Math.sin(t * 9) * .05 * mv); h.rotation.set(-.05 - q * .25, w * .6 - q * .6 + Math.sin(t * 1.3) * .18 * (1 - w), Math.sin(t * 1.7) * .08 * (1 - w)); aR.rotation.set(-.35 - w * 2.4 - q * .75 + br, q * .5, -.2 - w * .35); aL.rotation.set(-.95 + w * .7 + q * .5 - br, w * .5 - .45, .1 + q * .3); sh.rotation.x = .95 - w * .7; tl.forEach((q, i) => q.rotation.set(i ? .1 : -.6, Math.sin(t * 3 - i * .7) * .22, 0)); };
  } else if (type === 'bones') { // skeleton soldier in a torn coat
    const bn = 0xf2ead6, bd = 0xcbbd9f, ct = shade(1), cd = shade(.65), rs = 0xb5583a, wd = 0x8a5c3e, dk = 0x2a2430;
    const bone = (loft, x, y0, y1, r, z0 = 0, z1 = 0) => { const d = y1 - y0, e = z1 - z0; loft([[x, y0, z0, r * .8, r * .8], [x, y0 + d * .07, z0 + e * .07, r * 1.5, r * 1.4], [x, y0 + d * .22, z0 + e * .22, r * .85, r * .85], [x, y0 + d * .5, z0 + e * .5, r * .75, r * .75], [x, y0 + d * .8, z0 + e * .8, r * .85, r * .85], [x, y0 + d * .94, z0 + e * .94, r * 1.45, r * 1.35], [x, y1, z1, r * .8, r * .8]], bn, bd, 12); };
    const u = group(b, 0, .98, 0);
    part(u, 'ribs', ({ loft, ell }) => {
      for (let i = 0; i < 10; i++) ell(0, .04 + i * .078, -.06 + Math.sin(i * .33) * .02, .055, .032, .055, i % 2 ? bn : bd);
      for (let i = 0; i < 6; i++) [-1, 1].forEach(q => { const w = [.15, .185, .205, .21, .195, .15][i], y = .3 + i * .065; loft([0, .5, 1, 1.5, 2, 2.6].map(a => [q * Math.sin(a) * w, y - Math.sin(a * .7) * .045, -.05 - Math.cos(a) * .02 + (1 - Math.cos(a)) * .085, .017, .021]), bn, bd, 8); });
      loft([[0, .28, .125, .02, .012], [0, .46, .14, .035, .014], [0, .63, .12, .045, .016]], bn, bd, 10);
      [-1, 1].forEach(q => { loft([[q * .02, .665, .1, .02, .02], [q * .16, .7, .06, .018, .018], [q * .31, .67, 0, .026, .026]], bn, bd, 10); loft([[0, 0, -.05, .05, .05], [q * .11, .06, -.03, .07, .035], [q * .17, .03, .03, .05, .035], [q * .09, -.07, .06, .03, .03]], bn, bd, 12); });
    });
    part(u, 'coat', ({ loft, ell }) => {
      [-1, 1].forEach(q => { loft([[q * .27, .7, -.02, .07, .13], [q * .26, .45, 0, .045, .15], [q * .25, .12, .01, .04, .15], [q * .29, -.2, .01, .045, .17], [q * .32, -.46 - (q + 1) * .05, .02, .02, .14]], ct, cd, 14); ell(q * .33, .7, -.01, .13, .075, .15, rs, 0x8a3f2c); ell(q * .36, .745, -.01, .09, .055, .11, 0xcf7450, rs); });
      loft([[0, .74, -.15, .22, .03], [0, .4, -.17, .25, .035], [0, .08, -.14, .24, .035], [0, -.25, -.2, .28, .035], [0, -.52, -.24, .24, .015]], cd, cd, 16);
      loft([[0, .03, 0, .245, .18], [0, .075, 0, .255, .19], [0, .12, 0, .245, .18]], wd, wd, 22); ell(0, .075, .19, .05, .045, .02, 0xe8c66a);
    });
    const h = group(u, 0, .94, .02);
    part(h, 'skull', ({ loft, ell, lock }) => { ell(0, .15, -.02, .165, .175, .19, bn, bd); loft([[0, .12, .08, .13, .1], [0, .04, .13, .105, .085], [0, -.03, .14, .075, .05], [0, -.055, .14, .06, .035]], bn, bn, 16); [-1, 1].forEach(q => { ell(q * .068, .105, .165, .046, .046, .03, dk); ell(q * .115, .035, .1, .035, .03, .06, bn); lock(q * .012, .035, .21, q * .2, 1, 0, .05, .012, dk, dk); }); for (let i = 0; i < 6; i++) ell(-.05 + i * .02, -.075, .172, .009, .018, .009, 0xffffff); });
    const jaw = group(h, 0, -.022, .005); part(jaw, 'jaw', ({ loft, ell }) => { loft([[-.1, .06, 0, .02, .03], [-.09, -.05, .06, .02, .032], [-.045, -.075, .15, .022, .032], [0, -.08, .17, .025, .034], [.045, -.075, .15, .022, .032], [.09, -.05, .06, .02, .032], [.1, .06, 0, .02, .03]], bn, bd, 10); for (let i = 0; i < 5; i++) ell(-.04 + i * .02, -.04, .165, .008, .014, .008, 0xffffff); });
    const arm = q => { const a = group(u, q * .36, .64, 0); part(a, 'arm', ({ loft, ell }) => { bone(loft, 0, 0, -.31, .034); bone(loft, -.022, -.34, -.6, .02); bone(loft, .024, -.34, -.6, .018); ell(0, -.65, .01, .045, .045, .04, bn); for (let k = 0; k < 4; k++) loft([[-.035 + k * .023, -.67, .02, .012, .012], [-.037 + k * .025, -.73, .04, .011, .011], [-.035 + k * .024, -.73, .08, .009, .009]], bn, bd, 8); }); return a; }, aR = arm(-1), aL = arm(1);
    const wp = group(aR, 0, -.7, .05); part(wp, 'hilt', ({ loft, ell }) => { loft([[0, 0, -.12, .024, .024], [0, 0, .14, .024, .024]], dk); ell(0, 0, .15, .09, .09, .025, rs); ell(0, 0, -.14, .035, .035, .035, 0xe8c66a); loft([[0, -.08, .14, .012, .012], [0, -.12, .02, .012, .012], [0, -.03, -.12, .012, .012]], rs, rs, 8); });
    add(wp, blade('sabre', [[.15, -.04], [.7, -.1, 1.15, .2], [.72, .02, .15, .04]], .012), steelM(), 0, 0, 0, 1, 1, 1, 0, -Math.PI / 2);
    const sh = group(aL, .04, -.55, .12); const lathe = (k, pts) => G(k, () => new T.LatheGeometry(pts.map(q => new T.Vector2(...q)), 32)); add(sh, lathe('shw', [[0, -.02], [.36, -.02], [.4, .01], [.38, .05], [.32, .04], [0, .07]]), m(wd, { side: T.DoubleSide }), 0, 0, 0, 1, 1, 1, 1.57); add(sh, lathe('shc', [[.31, .045], [.2, .085], [.1, .1]]), m(ct, { side: T.DoubleSide }), 0, 0, .008, 1, 1, 1, 1.57); add(sh, ball(), m(rs), 0, 0, .1, .11, .11, .07);
    const L = [-.11, .11].map(x => { const l = group(b, x, .95, 0); part(l, 'leg', ({ loft, ell }) => { bone(loft, 0, 0, -.42, .042, 0, .03); bone(loft, 0, -.45, -.82, .034, .03, 0); ell(0, -.43, .06, .038, .045, .03, bn); loft([[0, -.6, .015, .075, .08], [0, -.72, .005, .068, .072], [0, -.86, 0, .07, .08], [0, -.92, .02, .075, .1]], wd, 0x6b4630, 14); loft([[0, -.9, -.09, .05, .04], [0, -.89, 0, .08, .06], [0, -.905, .14, .075, .045], [0, -.92, .24, .04, .025]], wd, 0x4e3425, 14); }); return l; });
    anim = (t, w, mv, x) => { // loose, rattling walk that suddenly snaps tight for the cut
      const s = Math.sin(t * 9) * mv, q = x.rel, st = Math.max(w, q), rt = Math.sin(t * 31) * .025 * (mv + w); L[0].rotation.x = s * .7 + st * .4; L[1].rotation.x = -s * .7 - st * .45; b.position.y = Math.abs(Math.cos(t * 9)) * .07 * mv - st * .06; b.position.z = -w * .15 + q * .55; b.rotation.z = Math.sin(t * 9) * .07 * mv + Math.sin(t * 1.1) * .03;
      u.rotation.set(.08 - w * .2 + q * .45, w * -.9 + q * .95, Math.sin(t * 3) * .05 + rt); h.rotation.set(-q * .2, w * .7 - q * .7 + Math.sin(t * .8) * .3 * (1 - w) * (1 - mv), Math.sin(t * 2.1) * .14 + rt * 2); jaw.rotation.x = Math.abs(Math.sin(t * 6)) * .18 + w * .3 + q * .2; aR.rotation.set(-.5 - w * 2.2 - q * .7, q * .55, -.15 - w * .55); aL.rotation.set(-1.05 + w * .5 + q * .6 + rt, -.35, .1 + q * .4); sh.rotation.x = 1.05 - w * .5; };
  } else if (type === 'cap') {
    const h = group(b, 0, .75, 0); add(b, cyl(), m(0xf6e6c8), 0, .45, 0, .42, .9, .42); eyes(b, .62, .4, .16, .07);
    add(h, G('dome', () => new T.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, 1.6)), m(col, { side: T.DoubleSide }), 0, 0, 0, .95, .75, .95);
    for (let i = 0; i < 7; i++) add(h, ball(), m(0xfff6e4), Math.cos(i * 2.4) * .62, .48 - (i % 2) * .12, Math.sin(i * 2.4) * .62, .13, .08, .13);
    for (let i = 0; i < 6; i++) add(b, cone(), m(0xffffff), -.25 + i * .1, .34, .4, .04, .13, .04, Math.PI);
    [-.24, .24].forEach(x => add(b, ball(), m(0xd8b98a), x, .08, .08, .2, .13, .28));
    anim = (t, w) => { const s = Math.sin(t * 9); b.position.y = Math.abs(s) * .28; b.scale.set(1 + w * .2, 1 - w * .32 + s * .04, 1 + w * .2); h.rotation.x = -w * .55; };
  } else if (type === 'crab') {
    add(b, ball(), m(col), 0, .68, 0, .95, .58, .75); add(b, cyl(), m(0x4f4a4a), 0, 1.2, 0, .42, .16, .42); add(b, ball(), m(0xffe08a), 0, 1.36, 0, .13); eyes(b, .8, .68, .24, .1);
    const cl = [-1, 1].map(s => { const c = group(b, s * .9, .65, .45); add(c, ball(), m(col), s * .12, 0, .22, .3, .24, .42); add(c, cone(), m(0xfff0d8), s * .02, .06, .72, .11, .45, .11, 1.57); add(c, cone(), m(0xfff0d8), s * .25, .06, .7, .09, .4, .09, 1.57); return c; });
    const lg = []; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, l = group(b, s * .7, .5, -.4 + (i >> 1) * .32); add(l, cyl(), m(0x6b4a42), s * .28, -.2, 0, .07, .72, .07, 0, 0, s * .8); lg.push(l); }
    anim = (t, w) => { lg.forEach((l, i) => l.rotation.y = Math.sin(t * 11 + i * 1.6) * .35); b.position.y = Math.sin(t * 6) * .04; cl.forEach((c, i) => c.rotation.set(-w * 1.3, (i ? -1 : 1) * w * .3, 0)); };
  } else if (type === 'wisp') {
    const c = group(b, 0, 1.7, 0); add(c, ball(), m(col, { emissive: col, emissiveIntensity: .45 }), 0, 0, 0, .42, .42, .55); add(c, ball(), m(0xfff6e4), 0, .05, .4, .32); eyes(c, .1, .68, .14, .075);
    const wg = [-1, 1].map(s => { const w = group(c, s * .25, .15, 0); const wm = m(0xfff6e4, { side: T.DoubleSide, transparent: true, opacity: .85 }); add(w, ball(), wm, s * .65, .15, -.1, .65, .04, .45); add(w, ball(), wm, s * .45, -.05, -.5, .42, .04, .35); return w; });
    [-.12, .12].forEach(x => add(c, cyl(), m(0x4a4038), x, .42, .5, .02, .4, .02, .5));
    anim = (t, w) => { c.position.y = 1.7 + Math.sin(t * 2.6) * .22; const f = Math.sin(t * 17) * .75; wg[0].rotation.z = -f; wg[1].rotation.z = f; c.scale.setScalar(1 + w * .35); };
  } else {
    const s = m(col), d = m(new T.Color(col).multiplyScalar(.75)); add(b, boulder(), s, 0, 1.55, 0, .85, .8, .7); add(b, boulder(), d, 0, .95, 0, .55, .45, .5); const h = group(b, 0, 2.35, .1); add(h, boulder(), d, 0, 0, 0, .42, .4, .42); eyes(h, .03, .36, .14, .07, 0xffe08a);
    const ar = [-1, 1].map(q => { const a = group(b, q * .95, 1.95, 0); add(a, boulder(), d, q * .1, -.35, 0, .3, .48, .3); add(a, boulder(), s, q * .15, -1.05, .1, .42, .46, .42); return a; });
    const lg = [-1, 1].map(q => { const l = group(b, q * .38, .85, 0); add(l, boulder(), s, 0, -.45, 0, .33, .5, .36); return l; });
    anim = (t, w) => { lg[0].rotation.x = Math.sin(t * 5) * .45; lg[1].rotation.x = -Math.sin(t * 5) * .45; ar.forEach((a, i) => a.rotation.x = Math.sin(t * 5 + i * 3) * .35 * (1 - w) - w * 2.7); b.rotation.z = Math.sin(t * 5) * .04; };
  }
  return { g, b, mats, anim };
};
// The Ember Ogre: modelled at human scale around the feet, then doubled. Each limb hangs from a pivot group.
const makeOgre = B => {
  const g = new T.Group(), sc = group(g), b = group(sc), mats = [], m = (c, o) => { const x = S_M(c, o); mats.push(x); return x; }; sc.scale.setScalar(2.05);
  const c = B.color, lt = 0xc4583a, iron = 0x3f4249, il = 0x767c87, brz = 0xb07a35, bl = 0xdba85a, hot = B.glow;
  const vc = m(0xffffff, { vertexColors: true, side: T.DoubleSide, sc: .85, st: .85, bp: .035, gl: [20, .13], rim: .3 }), kindOf = q => [0x6b4a33, 0x54382a, 0x4a3128].includes(q) ? 'fur' : [iron, il, brz, bl].includes(q) ? 'metal' : 'hide', part = (p, k, f) => add(p, sculpt('ogre' + k, f, kindOf), vc, 0, 0, 0, 1);
  const pivot = (p, x, y, z) => { const a = group(p, x, y, z); a.inner = group(a, -x, -y, -z); return a; };
  const heat = m(hot, { emissive: hot, emissiveIntensity: .8 });
  const TR = [[.85, 0, .38, .32], [1.05, .05, .5, .45], [1.3, .08, .55, .5], [1.6, .04, .61, .43], [1.85, -.02, .56, .36], [2.02, -.02, .32, .27], [2.14, .05, .22, .22]];
  const surf = (a, y) => { let i = 0; while (i < TR.length - 2 && TR[i + 1][0] < y) i++; const t = (y - TR[i][0]) / (TR[i + 1][0] - TR[i][0]), q = k => lerp(TR[i][k], TR[i + 1][k], t); return [Math.sin(a) * q(2) * 1.01, y, q(1) + Math.cos(a) * q(3) * 1.01]; };
  const hideKilt = (loft, z, out) => { for (let i = 0; i < 9; i++) { const x = -.5 + i / 8, l = .6 * (.78 + .22 * Math.sin(i * 2.3)), k = i % 2 ? 0x6b4a33 : 0x54382a; loft([[x * .8, 1.05, z, .03, .015], [x * .9, .99, z + out * .15, .08, .022], [x * 1.05, 1.05 - l * .6, z + out * .75, .082, .02], [x * 1.12, 1.05 - l, z + out, .02, .008]], k, k, 10); } };

  const u = pivot(b, 0, .98, 0), ui = u.inner;
  part(ui, 'torso', ({ loft, ell }) => {
    loft(TR.map(r => [0, ...r]), c, lt, 32, 5); [-1, 1].forEach(q => { ell(q * .25, 1.69, .33, .27, .15, .11, lt); ell(q * .3, 2, -.04, .28, .15, .2, c); });
    for (let i = 0; i < 3; i++) [-1, 1].forEach(q => ell(q * .13, 1.45 - i * .13, .545 - i * .012, .12, .06, .03, lt));
  });
  add(ui, sculpt('ogrecracks', ({ loft }) => [[[-.5, 1.75], [-.36, 1.58], [-.42, 1.42], [-.2, 1.28], [-.26, 1.13]], [[-.36, 1.58], [-.1, 1.52], [.02, 1.4]], [[.58, 1.8], [.45, 1.62], [.58, 1.46], [.4, 1.3], [.5, 1.14]], [[.45, 1.62], [.2, 1.58]], [[-1.1, 1.6], [-.95, 1.4], [-1.1, 1.2]], [[1.1, 1.5], [.95, 1.32], [1.1, 1.12]], [[2.7, 1.85], [2.9, 1.6], [2.75, 1.4], [2.95, 1.2]], [[3.6, 1.8], [3.4, 1.55], [3.55, 1.3]]].forEach(k => loft(k.map((q, i) => { const s = surf(q[0], q[1]), pec = Math.abs(q[0]) < .75 && q[1] > 1.55 ? .035 : 0, w = i === k.length - 1 ? .004 : .02; return [s[0], s[1], s[2] + pec, w, w]; }), 0xffffff, 0xffffff, 8, 4))), heat, 0, 0, 0, 1);
  part(b, 'belt', ({ loft, ell }) => { hideKilt(loft, .4, .12); hideKilt(loft, -.34, -.1); loft([[0, .98, .05, .5, .44], [0, 1.04, .05, .53, .48], [0, 1.1, .055, .52, .47]], 0x33241f, 0x4a352c, 30); ell(0, 1.04, .52, .14, .115, .045, brz, bl); });

  const arms = [-1, 1].map(q => {
    const a = pivot(ui, q * .62, 1.84, 0), h = q < 0 ? [-1.02, .98, .38] : [1.02, 1.02, .42], e = [q * .92, 1.38, .02], at = k => e.map((v, i) => lerp(v, h[i], k));
    part(a.inner, 'arm' + q, ({ loft, ell }) => {
      ell(q * .62, 1.86, -.01, .27, .25, .26, c); loft([[q * .62, 1.86, 0, .19, .2], [q * .8, 1.6, 0, .21, .22], [...e, .15, .155], [...at(.35), .185, .185], [...at(.85), .115, .115], [...h, .1, .1]], c, lt, 18, 4);
      ell(h[0], h[1] - .02, h[2] + .04, .15, .14, .15, c); for (let k = 0; k < 4; k++) loft([[h[0] - .09 + k * .06, h[1] + .06, h[2] + .1, .034, .034], [h[0] - .09 + k * .06, h[1] + .02, h[2] + .2, .036, .036], [h[0] - .09 + k * .06, h[1] - .09, h[2] + .17, .032, .032]], c, lt, 10); ell(h[0] - q * .13, h[1] + .02, h[2] + .1, .045, .05, .09, lt);
      loft([[...at(.38), .2, .2], [...at(.6), .175, .175], [...at(.8), .14, .14]], iron, il, 20); [.42, .78].forEach(k => loft([[...at(k - .03), .2 - (k - .4) * .13, .2 - (k - .4) * .13], [...at(k + .03), .2 - (k - .4) * .13, .2 - (k - .4) * .13]], brz, bl, 20));
      if (q > 0) { loft([[.44, 2.2, -.02, .06, .2], [.62, 2.17, 0, .13, .34], [.86, 2, 0, .13, .36], [1, 1.74, 0, .06, .3]], iron, il, 22, 4); [[.55, 2.28, .1], [.76, 2.2, .1], [.93, 2.02, .1]].forEach((s, i) => loft([[s[0], s[1], s[2], .07, .07], [s[0] + .06 + i * .04, s[1] + .14 - i * .03, s[2], .045, .045], [s[0] + .12 + i * .07, s[1] + .3 - i * .08, s[2], .003, .003]], brz, bl, 12)); }
    }); return a;
  });
  const legs = [-1, 1].map(q => { const l = pivot(b, q * .26, .98, 0); part(l.inner, 'leg' + q, ({ loft, ell }) => {
    loft([[q * .22, 1, 0, .25, .28], [q * .29, .78, .05, .25, .27], [q * .34, .5, .08, .165, .18], [q * .35, .3, -.02, .16, .17], [q * .35, .1, 0, .12, .14]], c, lt, 18, 4); loft([[q * .35, .1, -.17, .08, .07], [q * .35, .1, 0, .15, .12], [q * .36, .07, .2, .17, .08], [q * .36, .05, .3, .14, .05]], c, lt, 16);
    for (let k = 0; k < 4; k++) { ell(q * .36 - .12 + k * .08, .05, .33, .048, .045, .08, lt); ell(q * .36 - .12 + k * .08, .06, .4, .03, .025, .03, 0x33262a); }
  }); return l; });

  const h = group(ui, 0, 2.24, .16); h.scale.setScalar(1.15);
  part(h, 'head', ({ loft, ell }) => {
    loft([[0, -.1, 0, .2, .2], [0, .02, .02, .27, .26], [0, .18, 0, .255, .26], [0, .3, -.03, .17, .18]], c, lt, 24, 4); loft([[0, -.06, .02, .26, .12], [0, -.11, .2, .25, .11], [0, -.1, .34, .17, .085], [0, -.09, .39, .06, .05]], c, lt, 20); ell(0, .06, .29, .075, .06, .075, lt);
    loft([[-.17, -.02, .24, .012, .012], [0, -.035, .345, .014, .014], [.17, -.02, .24, .012, .012]], 0x3a1614, 0x3a1614, 8);
    [-1, 1].forEach(q => { loft([[q * .12, -.05, .33, .035, .035], [q * .135, .02, .355, .03, .03], [q * .13, .085, .345, .003, .003]], 0xf4e4c2, 0xf4e4c2, 10); loft([[q * .25, .05, -.02, .04, .05], [q * .38, .07, -.07, .065, .025], [q * .5, .1, -.11, .006, .006]], c, lt, 12);
      const s = []; for (let i = 0; i < 13; i++) { const t = i / 12, a = -.6 + t * 5.4, r = .26 - t * .12; s.push([q * (.17 + t * .36), .1 + Math.cos(a) * r, -.1 - Math.sin(a) * r, .088 * (1 - t) + .008, .088 * (1 - t) + .008]); } loft(s, 0x4a3b34, 0x8a7360, 14, 3); });
  });
  part(h, 'helm', ({ loft, ell }) => { // open-faced iron bowl, bronze brow, cheek guards, flame crest
    loft([[0, .165, -.01, .296, .3], [0, .24, -.015, .293, .298], [0, .33, -.025, .235, .245], [0, .4, -.035, .12, .13], [0, .42, -.035, .02, .02]], iron, il, 30, 4); loft([[0, .15, -.005, .3, .305], [0, .185, -.005, .318, .324], [0, .22, -.01, .3, .306]], brz, bl, 30, 4);
    loft([[0, .2, .315, .055, .03], [0, .13, .345, .035, .022], [0, .07, .375, .02, .014]], bl, brz, 12);
    [-1, 1].forEach(q => { loft([[q * .275, .17, .1, .025, .09], [q * .285, .04, .13, .025, .085], [q * .262, -.08, .19, .022, .05], [q * .24, -.13, .22, .006, .01]], iron, il, 14, 4); for (let k = 0; k < 4; k++) { const a = .35 + k * .5; ell(q * Math.sin(a) * .318, .186, -.005 + Math.cos(a) * .324, .02, .02, .02, 0xf0cf8a); } });
    loft([[0, .15, -.27, .2, .03], [0, .02, -.31, .23, .03], [0, -.1, -.36, .2, .015]], iron, il, 16);
    [[.17, .2, .16], [.04, .29, .22], [-.1, .33, .2], [-.22, .26, .16]].forEach(([z, y, l]) => loft([[0, y + .04, z, .028, .075], [0, y + .04 + l * .55, z - .035, .024, .06], [0, y + .04 + l, z - .13, .003, .004]], bl, brz, 12, 4));
  });
  [-1, 1].forEach(q => add(h, ball(), heat, q * .1, .095, .275, .036, .024, .03));

  // volcanic-stone double axe: chipped black blades with a molten edge
  const wp = group(arms[0].inner, -1.02, .98, .44), bladeG = (k, pts, d) => G(k, () => { const s = new T.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p => p.length > 2 ? s.quadraticCurveTo(...p) : s.lineTo(...p)); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .03, bevelSegments: 3, curveSegments: 16 }).translate(0, 0, -d / 2); });
  part(wp, 'haft', ({ loft, ell }) => { loft([[0, -.62, 0, .045, .045], [0, .3, 0, .05, .05], [0, 1.32, 0, .055, .055]], 0x4a3128, 0x64453a, 14); for (let i = 0; i < 5; i++) loft([[0, -.28 + i * .11, 0, .06, .06], [0, -.2 + i * .11, 0, .064, .064]], 0x7a2f22, 0x9a4030, 14); ell(0, -.66, 0, .085, .09, .085, brz, bl); [.7, 1.18].forEach(y => loft([[0, y - .05, 0, .085, .085], [0, y, 0, .105, .105], [0, y + .05, 0, .085, .085]], brz, bl, 20)); loft([[0, 1.28, 0, .06, .06], [0, 1.42, 0, .05, .05], [0, 1.62, 0, .004, .004]], iron, il, 12); });
  [0, Math.PI].forEach(r => {
    add(wp, bladeG('obs', [[.02, .15], [.2, .13], [.36, .3], [.5, .46], [.56, .28], [.53, .24], [.6, .02], [.55, -.06], [.57, -.24], [.46, -.42], [.34, -.27], [.2, -.13], [.02, -.15]], .09), m(0x2b2730, { flatShading: true }), 0, .94, 0, 1, 1, 1, 0, r);
    add(wp, bladeG('edge', [[.5, .46], [.56, .28], [.53, .24], [.6, .02], [.55, -.06], [.57, -.24], [.46, -.42], [.62, -.26], [.66, 0], [.62, .3]], .025), heat, 0, .94, 0, 1, 1, 1, 0, r);
  });

  let pt = 0, pw = 0, k = 0, s = 0, hold = 0;
  return { g, b, mats, anim(t, w, mv) {
    const dt = clamp(t - pt, 0, .05); pt = t; const down = this.stag > 0, swing = this.mv === 'sweep'; // the moment a wind-up ends, the axe comes down
    if (pw > .5 && w < .1 && !down) hold = .42; pw = w; hold -= dt; k = w > k ? w : Math.max(w, k - dt * 9); s += ((hold > 0 ? 1 : 0) - s) * Math.min(1, dt * (hold > 0 ? 24 : 6));
    const st = Math.sin(t * 4) * mv, br = Math.sin(t * 1.7) * .03, mix = (a, wind, hit) => lerp(lerp(a, wind, k), hit, s), [R, L] = arms;
    legs[0].rotation.x = st * .42 - s * .25; legs[1].rotation.x = -st * .42 + s * .2; b.position.y = Math.abs(Math.cos(t * 4)) * .035 * mv - k * .02;
    u.rotation.set(mix(.06 + br, swing ? .05 : -.22, .42), mix(st * .08, swing ? -1 : -.12, swing ? .95 : .12), 0);
    R.rotation.set(mix(-st * .2 + br, swing ? -1 : -2.5, swing ? -1.1 : -1.05), 0, mix(0, swing ? -.25 : .12, .1)); L.rotation.set(mix(st * .25 - br, -.7, .35), 0, mix(.04, .3, .2));
    wp.rotation.set(mix(.28, swing ? 2.4 : .3, swing ? 2.6 : 2.75), mix(.35, swing ? 0 : 1.57, swing ? 0 : 1.57), mix(.1, 0, 0)); h.rotation.set(.08 - k * .1 - s * .25 + (down ? .35 : 0), Math.sin(t * .9) * .12 * (1 - k), 0);
    const hurtBy = this.max ? 1 - this.hp / this.max : 0, glow = .55 + hurtBy * .9 + Math.sin(t * (3 + hurtBy * 6)) * .15 * (1 + hurtBy); heat.userData.i = glow; if (!this.lit) heat.emissiveIntensity = glow; // cracks blaze as he weakens
  } };
};
// The Crimson Warlord: the model is in warlord.js, its attack effects in warlord-fx.js. The game's wind-up timer drives each attack, so blows land as the red warning ends.
const makeRatWarlord = () => {
  const K = 1.95, m = makeWarlord(T, WARLORD_DATA), g = new T.Group(), b = group(g); b.add(m.g); m.g.scale.setScalar(K);
  const fx = makeWarlordFX(T, m, { scale: K, ground: (x, z) => height(x * K, z * K) / K, reach: [3 / K, 7 / K, 11 / K], spikes: .5 }), after = dt => { if (!fx.group.parent) scene.add(fx.group); fx.update(dt); };
  g.addEventListener('removed', () => drop(fx.group)); let u = -1, mv = '', pt = 0, spent = 0;
  return { g, b, mats: m.mats, loaded: m.ready, prep() { if (!fx.group.parent) scene.add(fx.group); }, after, anim(t, w, walk) {
    const dt = clamp(t - pt, 0, .05), M = m.MOVES; pt = t;
    if (this.stag > 0) u = -1;
    else if (this.wind > 0) { mv = this.mv; const hit = M[mv].hits[0], s = .16; u = this.wind > s ? smooth(clamp(1 - (this.wind - s) / (this.w0 - s), 0, 1)) * (hit - s) : hit - this.wind; } // draw back slowly, then strike at full speed
    else if (u >= 0) { const { hold, end } = M[mv]; u += dt; if (this.tired > end - hold) u = Math.min(u, Math.max(hold, u - dt)); if (u >= end) u = -1; } // spent: stays bent over the axe, and straightens up as the opening ends
    spent = lerp(spent, u >= 0 && this.tired > .35 && this.wind <= 0 && u >= M[mv].hold ? 1 : 0, Math.min(1, dt * 7));
    if (u >= 0) { m.attack(t, mv, u); if (spent > .01) m.pant(t, spent, mv === 'sweep' ? 3.4 : 1); g.updateMatrixWorld(true); fx.play(mv, u, dt); } else { m.anim(t, walk); fx.idle(); }
    after(dt); shake = Math.max(shake, fx.shake * .8);
  } };
};
// Kilnheart, the armored ox with the burning hammer: minotaur.js (model and moves), minotaur-fx.js (fire), minotaur-voice.js (roars), minotaur-data.js (11 MB, so the four files load when his floor is entered).
const OX_FILES = ['minotaur-voice.js', 'minotaur-fx.js', 'minotaur.js', 'minotaur-data.js']; let oxLoad = null;
const loadOx = () => oxLoad || (oxLoad = Promise.all(OX_FILES.map(f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => { s.remove(); no(f); }; document.head.append(s); }))).catch(e => { oxLoad = null; throw e; }));
const makeOx = B => {
  const K = 1.95, g = new T.Group(), b = group(g), mats = [], was = {}; let m = null, fx = null, vox = null, old = null, gone = false, u = -1, lu = 9, mv = '', pt = 0, hp = B.hp, ow = 0, howl = null, wait = 0;
  const cry = k => { if (k === 'roar' || k === 'rage') howl = { t: pt, d: k === 'roar' ? 1.8 : 2.2 }; if (vox && !(window.SKYVOX && !SKYVOX.on)) vox.cry(k); };
  const loaded = loadOx().then(() => { if (gone) return; const M = makeMinotaur(T, MINOTAUR_DATA); return M.ready.then(() => { if (gone) return drop(M.g);
    m = M; m.g.scale.setScalar(K); m.mats[0].color.setScalar(1.55); b.add(m.g); mats.push(...m.mats); vox = makeMinotaurVoice(() => [AC, bus.fx]); vox.warm();
    fx = makeMinotaurFX(T, m, { scale: K, ground: (x, z) => height(x * K, z * K) / K, reach: [3 / K, 7 / K, 11 / K], spikes: .6, ringV: 11 / K, fan: () => ({ n: was.rage ? 9 : 6, gap: .24, v: 11 / K }) }); }); // the fire keeps pace with the shots and rings that hurt
  }).catch(() => { if (gone) return; old = makeBoss({ ...B, top: 'kiln' }); b.add(old.g); mats.push(...old.mats); }); // files missing: the old stone Kilnheart stands in
  g.addEventListener('removed', () => { gone = true; if (fx) drop(fx.group); if (vox && !was.dead) vox.stop(); });
  const CRIES = { slam: [[.35, 'atk3']], sweep: [[.29, 'atk2']], fan: [[.33, 'atk1']], ring: [[.42, 'atk0']], charge: [[.02, 'snort'], [.28, 'snort'], [.5, 'charge']] };
  const burn = dt => { if (!fx) return; if (!fx.group.parent) scene.add(fx.group); fx.update(dt); };
  return { g, b, mats, loaded, prep() { if (fx && !fx.group.parent) scene.add(fx.group); }, after(dt) { if (!was.dead) { was.dead = 1; cry('death'); } burn(dt); }, anim(t, w, walk) {
    const dt = clamp(t - pt, 0, .05); pt = t; if (old) return old.anim(t, w, walk); if (!m) return; const M = m.MOVES;
    if (this.awake && !was.awake) { was.awake = 1; wait = t + .55; } if (wait && t >= wait) { wait = 0; cry('roar'); } if (this.raged && !was.rage) { was.rage = 1; cry('rage'); } if (state === 'dead' && this.awake && !was.won) { was.won = 1; cry('roar'); }
    if (this.stag > 0 && !was.stag) cry('stag'); was.stag = this.stag > 0; if (this.hp < hp && this.wind <= 0 && !this.charge && t > ow && Math.random() < (hp - this.hp > this.max * .02 ? .8 : .3)) { ow = t + 1.6; cry('hurt'); } hp = this.hp;
    if (this.stag > 0) u = -1;
    else if (this.wind > 0) { if (u < 0 || !was.wind) { lu = -1; if (this.mv !== 'charge' && Math.random() < .55) cry('growl'); } mv = this.mv; const hit = M[mv].hits[0], s = .16; u = mv === 'charge' ? .5 * (1 - this.wind / this.w0) : this.wind > s ? smooth(clamp(1 - (this.wind - s) / (this.w0 - s), 0, 1)) * (hit - s) : hit - this.wind; } // draws back slowly, then strikes at full speed; before a charge he paws the ground
    else if (this.charge && mv === 'charge') u = .54 + .38 * clamp(1 - this.charge.d / (this.charge.d0 || this.charge.d + .001), 0, 1); // the game moves him, the model only runs
    else if (u >= 0) { u += dt; if (u >= M[mv].end) u = -1; }
    was.wind = this.wind > 0;
    if (u >= 0) { for (const [q, k] of CRIES[mv]) if (lu < q && u >= q) cry(k); lu = u; m.attack(t, mv, u); if (mv === 'charge') m.b.position.z = 0; g.updateMatrixWorld(true); fx.play(mv, u, dt); howl = null; }
    else { const x = howl ? (t - howl.t) / howl.d : 1; if (x < 1 && walk < .3) m.roar(t, Math.min(1, x * 7, (1 - x) * 4)); else m.anim(t, walk); fx.idle(); }
    burn(dt); shake = Math.max(shake, fx.shake * .8);
  } };
};
const makeBoss = B => {
  if (B.top === 'ox') return makeOx(B);
  if (B.top === 'warlord') return makeRatWarlord();
  if (B.top === 'ogre') return makeOgre(B);
  const g = new T.Group(), b = group(g), mats = [], m = (c, o) => { const x = W_M(c, 'rock', .3, o); mats.push(x); return x; };
  const s = m(B.color), d = m(new T.Color(B.color).multiplyScalar(.7)), gl = new T.MeshBasicMaterial({ color: B.glow });
  const t = group(b, 0, 3.1, 0); add(t, boulder(), s, 0, .5, 0, 2.1, 1.9, 1.6); add(t, boulder(), d, 0, -.8, 0, 1.3, 1, 1.1); add(t, ball(), gl, 0, .45, 1.32, .5, .5, .35);
  const h = group(t, 0, 2.15, .5); add(h, boulder(), d, 0, .1, 0, .85, .75, .85); [-.3, .3].forEach(x => add(h, ball(), gl, x, .15, .72, .13, .17, .08)); const jaw = add(h, boulder(), s, 0, -.42, .22, .72, .32, .72);
  const ar = [-1, 1].map(q => { const a = group(t, q * 2.05, 1.1, 0); add(a, boulder(), d, 0, .1, 0, .85); add(a, boulder(), s, q * .35, -1.15, .1, .6, 1.05, .6); add(a, boulder(), s, q * .4, -2.65, .3, .95, 1, .95); add(a, G('hoop'), gl, q * .38, -1.85, .2, .32, .32, .5, 1.57); return a; });
  const lg = [-1, 1].map(q => { const l = group(b, q * .95, 1.9, 0); add(l, boulder(), d, 0, -.5, 0, .7, .9, .7); add(l, boulder(), s, 0, -1.5, .2, .85, .5, 1); return l; });
  if (B.top === 'kiln') { add(t, cyl(), d, 0, 2, -.9, .85, 1.9, .85); add(t, cone(), gl, 0, 3.3, -.9, .55, 1.2, .55); for (let i = 0; i < 5; i++) add(t, box(), gl, -1 + i * .5, -.2, 1.35 - Math.abs(i - 2) * .16, .12, .5, .1); }
  if (B.top === 'horns') [-1, 1].forEach(q => { for (let i = 0; i < 4; i++) add(h, cone(), m(0xeaf6ff), q * (.65 + i * .36), .55 + i * .36, -.05 - i * .1, .26 - i * .045, .95, .26 - i * .045, 0, 0, -q * (1.1 - i * .3)); for (let i = 0; i < 3; i++) add(t, cone(), m(0xc8ecff), q * (.6 + i * .5), 1.95 - i * .25, -.6, .25, 1.3, .25, -.5, 0, -q * .4); });
  if (B.top === 'crown') { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; add(h, cone(), gl, Math.cos(a) * .65, .9, Math.sin(a) * .65, .1, 1 + (i % 2) * .5, .1); } for (let i = 0; i < 8; i++) add(t, box(), m(i % 2 ? 0xe4573d : 0x6fd0c0), -1.6 + i * .45, -.6, -1.25, .24, 4.4, .06, .25); }
  return { g, b, mats, anim: (t2, w, mv) => { lg[0].rotation.x = Math.sin(t2 * 4) * .4 * mv; lg[1].rotation.x = -Math.sin(t2 * 4) * .4 * mv; t.position.y = 3.1 + Math.sin(t2 * 1.6) * .1; t.rotation.x = -w * .25; ar.forEach((a, i) => a.rotation.set(-w * 2.6 + Math.sin(t2 * 1.6 + i) * .08, 0, (i ? 1 : -1) * (.12 + w * .2))); jaw.position.y = -.42 - w * .22; } };
};

/* ---------- One place at a time: the city, the open land and the cave ---------- */
let seeT = 0; const id0 = () => indoors() && INDOORS.id !== 'inn'; // shops have a little bell on the door
const see = (all = false) => { // hides what is too far away to matter
  if (window.VISTA) VISTA.see(!all && !cave && !indoors());
  if (indoors()) { [field, den, townWorld, motes, ...stones.map(q => q.g)].forEach(o => { if (o) o.visible = false; }); WILDS.see(false); return; }
  if (!all) { const town = joined() && !cave; field.visible = !cave && !(town && P.z < -40); den.visible = cave; if (townWorld && townWorld.parent) townWorld.visible = !cave; motes.visible = !cave && !airy(); stones.forEach(q => { q.g.visible = !cave; }); } else { field.visible = true; den.visible = false; }
  if (field.visible) chunks.forEach(q => { q.o.visible = all || Math.hypot(q.x - P.x, q.z - P.z) - q.r < q.far * (lite ? .6 : 1); }); WILDS.see(field.visible, all);
};
const moveTo = (x, z, face) => { if(cave)footing=DUNGEON.surface(run.pit,x,z-CAVES.CAVE_Z); P.sit = null; Object.assign(P, { x, z, face, y: height(x, z), mv: null, dodge: 0, hop: 0, spd: 0, pf: undefined, inv: Math.max(P.inv, 1) }); WILDS.resetFoot(); hero.g.position.set(P.x, P.y, P.z); hero.g.rotation.y = face; yaw = face + Math.PI; pitch = .16; look.x = look.z = look.y = undefined; trail = []; target = null; locked = false; clearHaz(); party.forEach((c, k) => place(c, x - Math.sin(face) * .8 + Math.cos(face) * [1.4, -1.4, 0][k], z - Math.cos(face) * (k === 2 ? 1.6 : .8) - Math.sin(face) * [1.4, -1.4, 0][k], face)); };
const setCave = v => { cave = v; if (v) cavelight(); else daylight(); see(); };
const blink = () => { const b = $('blink'); b.className = ''; void b.offsetWidth; b.className = 'on'; };
const goIn = () => {
  // A cave keeps its map, its dead and its chests until its guardian is beaten and every reward is collected.
  if(!online() && record.entered && record.done && !Object.keys(record.loot||{}).length && S.chests.includes(S.isle) && !(boss?.awake)){
    const replay=S.open>S.isle && S.chests.includes(S.isle);
    clearHaz();foes=foes.filter(e=>{if(!e.den)return true;drop(e.g);return false});
    boss=target=null;locked=false;drop(den);selectDungeon(S.isle,true);record.replay=replay;
    buildDungeon(ISLES[S.isle]);populateDungeon();
  }
  record.entered=true; S.found[S.isle] = true; store(); blink(); setCave(true); const p = CAVES.plan.at[0]; moveTo(p[0], CAVES.CAVE_Z + 2.4, Math.PI); sfx.heavy(); announceDungeon(); };
const goOut = () => { store(); blink(); setCave(false); moveTo(MOUTH.x + Math.sin(MOUTH.face) * 3.4, MOUTH.z + Math.cos(MOUTH.face) * 3.4, MOUTH.face); sfx.step(); };
// Through the door of a shop, and back out to the street. interiors.js has the rooms
const roomLight = () => { sky.visible = false; const c = sun.shadow.camera; sun.shadow.radius = 1; Object.assign(c, { left: -9, right: 9, top: 9, bottom: -9, far: 60 }); c.updateProjectionMatrix(); sun.shadow.normalBias = .025; const d = INDOORS.sunDir(); sunDir.set(d[0], d[1], d[2]).normalize(); INDOORS.sunAt(sun); };
const goRoom = d => travel(d.name, async () => {
  if (window.FPV) FPV.sheathe(true, true); clearHaz(); parts.length = 0; const p = await INDOORS.enter(d.id); see(); roomLight(); moveTo(p.x, p.z, p.face); pitch = fp() ? 0 : .12; INDOORS.tick(0, P); party.forEach((c, k) => INDOORS.pal(c, k, 0)); try { SMOOTH.prime(cam, post ? post.main : null, [townWorld, field, den, sky, ...foes.map(e => e.g), ...npcs.map(e => e.g)], samples()); SMOOTH.settle(); } catch (e) { console.warn(e); }
  if (!welcomeShop(d)) { resume(); banner(d.name, SHOPSUB[d.id], 2.6); } }, 'Entering ');
const shopTips = {
  blade: 'Compare attack power and level requirements before buying a sword. Equip your pick from your bag.',
  plate: 'Heavy armor reduces incoming damage and raises your maximum health. Look for the shield and health bonuses when comparing pieces.',
  coat: 'Light armor softens hits and helps stamina recover faster. Choose a coat if you like to dodge and keep moving.',
  forge: 'Equip the sword you want to improve before speaking to the smith. Each honing adds <b>6 attack</b> to that sword alone, up to six times.',
  potion: 'Tonics restore health immediately. Stock up before a tough fight and keep one handy on your hotbar.',
  bread: 'Bread and pies restore health over time. Eat before heading back into a fight to give the food time to work.',
  inn: 'Order a hot meal anytime. At night, ask the innkeeper for a free room. Go upstairs to <b>Room 2</b>, the middle door, and use the bed to wake fully healed. The door locks behind you when you leave after sleeping.</p><p><b>Well Rested</b> gives your whole party <b>+5% XP and +5% attack for 15 minutes</b>. Only one player needs to sleep. Check the green bed timer or your character sheet.</p><p>The bonus does not stack. To rent again, wait until the buff ends and it’s night.'
};
const guideArt = {
  market: [['w1','Sword'],['a1','Armour'],['tonic','Tonic']],
  blade: [['w1','Iron Shortsword'],['w2','Guard’s Longsword'],['w3','Steel Broadsword']],
  coat: [['a1','Padded Coat'],['a2','Leather Jerkin'],['a3','Ranger’s Leathers']],
  plate: [['a4','Chain Shirt'],['a5','Iron Cuirass'],['a6','Knight’s Plate']],
  forge: [['w1','Equip a sword'],['hone','Hone it'],['w1','+6 attack']],
  bread: [['loaf','Honey Loaf · 40 HP over 25 seconds']],
  potion: [['tonic','Tonic · 45 HP instantly']],
  inn: [['meal','Hot meals'],['bed','Room 2'],['rest','Well Rested · 15 min']]
};
function guideImages(id) {
  const bed = '<path d="M23 65V32M23 52H73V65M32 44H40M50 44H69" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>';
  return '<div style="display:flex;justify-content:space-evenly;align-items:start;background:#ffffff09;border-block:1px solid #c2e2ff33;padding:10px 0">' +
    guideArt[id].map(([key,label]) => {
      const src = window.GEAR_ART?.[key];
      const art = src ? '<img alt="" src="'+src+'" style="width:100%;height:100%;object-fit:contain">' :
        '<svg viewBox="0 0 96 96" aria-hidden="true" style="width:100%;height:100%;color:'+(key==='rest'?'#a8f4b3':'#ffda8d')+'">' +
        (key==='rest' ? '<circle cx="48" cy="48" r="45" fill="#16482d"/><path d="M39 9A40 40 0 1 0 76 20" stroke="currentColor" stroke-width="4" fill="none"/><path d="M48 9L34 2V16Z" fill="currentColor"/>' : '') + bed + '</svg>';
      return '<figure style="margin:0;flex:1;text-align:center"><div style="height:clamp(42px,10vh,82px);filter:drop-shadow(0 3px 4px #0006)">'+art+'</div><figcaption style="font-size:14px;color:#d5eaff">'+label+'</figcaption></figure>';
    }).join('') + '</div>';
}
function marketLesson() {
  talking = null;
  camHeld = false;
  bars(false);
  showPanel('The shopping district', `<div class="questSheet marketLesson">
    <h3>Gear up complete</h3>
    <p>Head east from the clock tower. Talk to a shopkeeper and choose <b>See what’s for sale</b>.</p>
    ${guideImages('market')}
    <p><b>Gear</b> · Compare swords at Garrick’s or armour at Perrin’s and Hilda’s. Buying gear equips it.</p>
    <p><b>Potions</b> · Buy Tonics from Mirelle. Drag one from your Bag to the hotbar for quick healing.</p>
    <footer><button data-a="map">Open map</button><button class="go" data-a="resume">Got it</button></footer>
  </div>`);
}
function welcomeShop(d) {
  if (!indoors() || INDOORS.id !== d.id || !guideArt[d.id] || S.shopVisits?.[d.id]) return false;
  resume(false);
  render(0);
  state = 'pause';
  unlock();
  showPanel('Welcome to ' + d.name, '<div style="max-height:60vh;overflow:auto">' + guideImages(d.id) +
    '<p>' + shopTips[d.id] + '</p><p>Approach the '+(d.id==='inn'?'innkeeper':'shopkeeper')+' and press <kbd>E</kbd> to talk.</p></div><button class="go" data-a="resume">Got it</button>');
  (S.shopVisits ||= {})[d.id] = true;
  store();
  return true;
}
const SHOPSUB = { blade: 'Swords', plate: 'Heavy armor', coat: 'Light armor', forge: 'Blade honing', potion: 'Potions', bread: 'Bread and pies', inn: 'Rest and hot meals' };
const goStreet = () => { if (!indoors()) return; blink(); const p = INDOORS.leave(); if (townWorld) townWorld.visible = true; setCave(false); moveTo(p.x, p.z, p.face); see(); sfx.step(); };
// Sleeping in the room upstairs: you lie down, the picture goes dark, and you wake at the hour you asked for
let partyResting = false, lastPartyRest = 0;
async function receivePartyRest(event) {
  if (event.started <= lastPartyRest || asleep || partyResting) return;
  lastPartyRest = event.started;
  if (restedLeft() <= 0) { S.restedUntil = Math.min(event.until, Date.now()+900000); store(); }
  const prior = state;
  partyResting = true;
  state = 'pause';
  P.mv = null; P.hold = null; P.queue = 0; P.guard = 0;
  unlock();
  const curtain = $('going');
  curtain.style.background = '#04060a';
  curtain.style.transition = 'opacity .8s';
  curtain.textContent = '';
  curtain.style.visibility = 'visible';
  curtain.style.opacity = 1;
  await pauseFor(Math.max(200, event.started + 1600-Date.now()));
  if (CITY) CITY.setTime(.36);
  if (indoors()) INDOORS.finishRest();
  curtain.style.opacity = 0;
  await pauseFor(1300);
  curtain.style.visibility = 'hidden';
  curtain.style.background = '#0b1622';
  curtain.style.transition = 'opacity .15s';
  partyResting = false;
  if (state === 'pause') {
    if (prior === 'play') resume();
    else state = prior;
  }
  banner('Well Rested', 'Party rest · +5% XP and +5% attack for 15 minutes',4);
}
let asleep = false; const sleepTill = async a => {
  if (asleep) return;
  if (restedLeft() > 0) { say('You are already well rested.',3); return; }
  if (!indoors() || INDOORS.id !== 'inn' || !INDOORS.open || CITY.night <= .5 || a !== 't-rest-am') { say('Rest is available at night.',3); return; }
  asleep = true; $('panel').hidden = true; bars(false); document.body.classList.remove('cine'); talking = null; state = 'pause'; unlock(); if (window.FPV) FPV.whole(); hero.g.visible = false; const b = INDOORS.bedAt(), c = $('going'), y = INDOORS.cur.spec.GY, from = cam.position.clone(), q0 = cam.quaternion.clone(), bed = new T.Vector3(b.x + .02, y + 1.06, b.z - .6), k = new T.PerspectiveCamera(); k.position.copy(bed); k.lookAt(b.x + .9, y + 1.55, b.z + 2.2); const q1 = k.quaternion.clone(), t0 = performance.now(), lie = v => { cam.position.lerpVectors(from, bed, v); cam.position.y += Math.sin(v * Math.PI) * .25; cam.quaternion.slerpQuaternions(q0, q1, v); };
  while (performance.now() - t0 < 1700) { lie(smooth((performance.now() - t0) / 1500)); INDOORS.tick(.016, P); await new Promise(requestAnimationFrame); } lie(1);
  c.style.transition = 'opacity .8s'; c.style.background = '#04060a'; c.textContent = ''; c.style.visibility = 'visible'; c.style.opacity = 1;
  const restEvent = {started:Date.now(),until:Date.now()+900000};
  if (online()) PALS.restParty(restEvent);
  await pauseFor(1100); CITY.act(a, X); INDOORS.finishRest(); S.restedUntil = restEvent.until;
  const innQuest = S.gear?.q?.inn === 1;
  if (innQuest) S.gear.q.inn = 2;
  store(); if (online()) PALS.slept(); INDOORS.tick(0, P); $('banner').style.opacity = 0; await pauseFor(500); c.style.opacity = 0; await pauseFor(1300);
  c.style.visibility = 'hidden'; c.style.transition = 'opacity .15s'; c.style.background = '#0b1622'; hero.g.visible = true; P.x = b.x + 1.02; P.z = b.z + .1; P.safe = null; P.face = .25; yaw = P.face + Math.PI; P.y = height(P.x, P.z); look.x = look.y = look.z = undefined; asleep = false; resume();
  if (innQuest) return banner('Quest complete · Well Rested', '+5% XP and +5% attack for 15 minutes', 5);
  banner(CITY.night > .5 ? 'Night' : 'Morning', 'You wake up rested', 3); };
const bedPanel = () => {
  state = 'pause'; unlock();
  showPanel('Your bed', restedLeft() > 0 ? '<p>You are already well rested.</p><button data-a="resume">Leave</button>' : CITY.night > .5
    ? '<p>Rest until morning for full healing and 15 minutes of Well Rested. +5% XP and +5% attack.</p><button class="go" data-a="t-rest-am">Rest until morning</button><button data-a="resume">Leave</button>'
    : '<p>Rest is available at night.</p><button data-a="resume">Leave</button>');
};

const entranceTarget = 20;
function fieldDiscovery(){
  const i=S.isle;
  if(inTown() || cave || indoors() || duel || going || cine || state!=='play')return;
  if(!found() && S.kills[i]>=entranceTarget){
    S.found[i]=true;
    store();
    sfx.level();
    banner('Boss entrance revealed',ISLES[i].boss.name+' • Open the world map',4);
  }
  if(!found() && TUTOR && !TUTOR.isOpen && !TUTOR.seen('field') && !P.jump && !P.mv && !P.hold){
    teach('field',false,{floor:i+1,target:entranceTarget,boss:ISLES[i].boss.name,level:ISLES[i].boss.entry});
  }
}
const passages = dt => { // called every step: the cave's way in and out, finding it, and the line between city and floor
  if ((seeT -= dt) <= 0) { seeT = .2; see(); } if (state !== 'play' || duel || cine || indoors()) return;
  if (cave) { if (P.z > CAVES.CAVE_Z + 4.5 && !fightOn()) goOut(); return; }
  const dx = P.x - MOUTH.x, dz = P.z - MOUTH.z, f = dx * Math.sin(MOUTH.face) + dz * Math.cos(MOUTH.face), a = dx * Math.cos(MOUTH.face) - dz * Math.sin(MOUTH.face); if (f < -1.5 && f > -5 && Math.abs(a) < 2.6 && P.y - height(MOUTH.x, MOUTH.z) < 4) return goIn();
  if (!found() && f > 0 && Math.hypot(dx, dz) < 6) { S.found[S.isle] = true; store(); sfx.level(); banner(run.rarity+' · '+run.name, ISLES[S.isle].boss.name+' • Recommended Lv. '+(ISLES[S.isle].boss.lvl+run.tier),3.6); }
  if (joined()) { const q = Math.hypot(P.x, P.z); if (S.town && q > 171) { S.town = false; banner(ISLES[0].name, 'Floor 1. ' + ISLES[0].sub, 3); if (!S.kills[0]) talk(ISLES[0].hello, 7); } else if (!S.town && q < 163) { S.town = true; banner(CITY.NAME, CITY.SUB, 3); } }
};

/* ---------- Effects ---------- */
const PN = 260; let pMesh, parts = [], pI = 0; const pD = V && null;
let trailM, trail = [], numsPool = [], fades = [], shake = 0, stop = 0, slowT = 0, rdt = 0; // stop: the frozen moment of a hit. slowT: a breath of slow motion after a kill or a parry. rdt: the real length of this step
const AIR = window.ATMOS, airy = () => !!AIR && AIR.on;
const burst = (x, y, z, n, col, spd = 5, size = .13, up = 2) => { if (airy()) return void AIR.burst(x, y, z, n, col, spd, size, up); for (let i = 0; i < n; i++) { const a = rand(6.283), e = rand(1, -.3), s = rand(spd, spd * .3); parts[pI] = { x, y, z, vx: Math.cos(a) * s, vy: e * s + up, vz: Math.sin(a) * s, l: rand(.65, .3), m: .65, s: size }; pMesh.setColorAt(pI, new T.Color(col)); pI = (pI + 1) % PN; } if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true; };
const impactDigits = [
  'M1 0H7V14H1Z', 'M2 2L5 0V14', 'M1 0H7V7H1V14H7', 'M1 0H7V14H1 M2 7H7',
  'M1 0V7H7 M7 0V14', 'M7 0H1V7H7V14H1', 'M7 0H1V14H7V7H1',
  'M1 0H7L4 14', 'M1 0H7V14H1Z M1 7H7', 'M7 7H1V0H7V14H1'
].map(path => new Path2D(path));
function heavyNumber(value, power) {
  const digits = String(value);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', digits + ' heavy damage');
  const height = Math.round((58 + 26 * power) * (innerHeight < 500 ? .7 : 1));
  const width = (digits.length * 11 + 5) * height / 20;
  const density = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  const c = canvas.getContext('2d');
  const unit = height * density / 20;
  c.setTransform(unit, 0, -.13 * unit, unit, 4 * unit, 3 * unit);
  const ice = c.createLinearGradient(0, 0, 0, 14);
  ice.addColorStop(0, '#ffffff');
  ice.addColorStop(.45, '#efffff');
  ice.addColorStop(1, power >= 1 ? '#9de9ff' : '#cef4ff');
  c.lineJoin = 'bevel';
  c.lineCap = 'square';
  for (const digit of digits) {
    const path = impactDigits[digit];
    if (path) {
      c.strokeStyle = '#182d46';
      c.lineWidth = 3.6;
      c.stroke(path);
      c.strokeStyle = ice;
      c.lineWidth = 1.85;
      c.stroke(path);
    }
    c.translate(11, 0);
  }
  const impact = document.createElement('b');
  impact.append(canvas);
  return impact;
}
const number = (x, y, z, txt, cls = '', power = 0) => {
  let n = numsPool.find(q => q.l <= 0);
  if (!n) { if (numsPool.length > 26) return; const el = document.createElement('div'); $('nums').append(el); n = { el, p: V() }; numsPool.push(n); }
  if (fp() && Math.hypot(x - P.x, z - P.z) < .5) { x -= Math.sin(yaw) * 1.8; z -= Math.cos(yaw) * 1.8; y -= .35; } // your own numbers float just ahead of your eyes
  const hvy = cls === 'hvy'; n.p.set(x + rand(.5, -.5), y + (hvy ? .25 : 0), z); n.l = hvy ? 1.3 : .85; n.el.className = 'num ' + cls + (hvy && power >= 1 ? ' max' : ''); n.el.textContent = hvy ? '' : txt; n.el.style.display = '';
  if (hvy) n.el.append(heavyNumber(txt, power));
};
const waveRing = (x, z, r, col) => { const m = new T.Mesh(G('wring', () => new T.RingGeometry(.86, 1, 56)), new T.MeshBasicMaterial({ color: col, transparent: true, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, height(x, z) + .35, z); scene.add(m); fades.push({ m, l: .4, t: .4, r }); if (airy()) { AIR.ring(x, height(x, z) + .1, z, r * 1.1, col, 2, .6); AIR.puff(x, height(x, z), z, Math.min(14, 4 + r), cave ? 0x8a8078 : ISLES[S.isle].path, 1 + r * .12); } };
let sayT = 0, banT = 0, titleFadeUntil=0;
// Hints and instructions are text only. Pass who (a companion) and the words without the name in front to have a line spoken.
const say = (t, s = 4, who, words = t, rate = 1) => { $('say').textContent = t; $('say').style.opacity = 1; sayT = s; if (!who) return; panelVoice = false; VX.say(who, words, { rate, begins: d => { if ($('say').textContent === t && sayT > 0) sayT = Math.max(sayT, d + .4); } }); };
const denClue = () => CAVES.clue;
const sealed = () => S.open <= S.isle && S.lvl < ISLES[S.isle].boss.entry; // the chamber stays shut until you reach the guardian's level
const banner = (a, b = '', s = 3) => { const e = $('banner'); e.children[0].textContent = a; e.children[1].textContent = b; e.style.opacity = 1; banT = s; };

/* ---------- Hazards: every enemy attack is one of these ---------- */
let hazards = [];
const telMat = o => new T.MeshBasicMaterial({ color: 0xff3b24, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false });
const hazard = h => {
  h.g = new T.Group(); const y = height(h.x, h.z);
  if (h.k === 'shot') { const m = add(h.g, ball(), new T.MeshBasicMaterial({ color: h.col || 0xffb347 }), 0, 0, 0, h.s || .3); m.castShadow = false; h.y = h.y || y + 1.1; h.life = 4; }
  else if (h.k === 'ring') { h.m = new T.Mesh(G('wring'), telMat(.85)); h.m.rotation.x = -Math.PI / 2; h.g.add(h.m); h.r = 1.5; }
  else {
    const geo = h.k === 'cone' ? () => new T.RingGeometry(.02, 1, 30, 1, -h.half + Math.PI / 2, h.half * 2) : h.k === 'lane' ? () => new T.PlaneGeometry(1, 1).translate(0, .5, 0) : () => new T.CircleGeometry(1, 40);
    const gg = G('tel' + h.k + (h.half || ''), geo), sx = h.k === 'lane' ? h.w * 2 : h.r;
    h.o = new T.Mesh(gg, telMat(.22)); h.m = new T.Mesh(gg, telMat(.45)); h.sx = sx;
    if (h.src?.k === 'knight') {
      h.col = h.k === 'lane' ? 0x50daff : h.k === 'circle' ? 0xff6336 : 0xffbd39;
      h.o.material.color.setHex(h.col); h.m.material.color.setHex(h.col);
    }
    [h.o, h.m].forEach((m, i) => { m.rotation.x = -Math.PI / 2; m.scale.set(sx, h.r, 1); m.position.y = i * .03; h.g.add(m); }); h.g.rotation.y = (h.a || 0) + Math.PI; h.t0 = h.t;
  }
  h.g.position.set(h.x, h.k === 'shot' ? h.y : y + .22, h.z); if (h.k !== 'shot') WILDS.tilt(h.g, h.x, h.z, h.r); scene.add(h.g); hazards.push(h); if (PALS) PALS.haz(h); return h;
};
const inHaz = (h, x, z, pad = .35) => {
  const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
  if (h.k === 'circle') return d < h.r + pad;
  if (h.k === 'cone') return d < h.r + pad && (d < 1 || Math.abs(angDiff(Math.atan2(dx, dz), h.a)) < h.half + .08);
  const f = dx * Math.sin(h.a) + dz * Math.cos(h.a), s = Math.abs(dx * Math.cos(h.a) - dz * Math.sin(h.a)); return f > -1 && f < h.r + pad && s < h.w + pad;
};
const clearHaz = src => { if (src && online()) PALS.cleared(src); hazards = hazards.filter(h => { if (!src || h.src === src) { drop(h.g); return false; } return true; }); };
const tickHaz = dt => {
  for (const h of hazards) {
    if (h.k === 'shot') {
      h.x += h.vx * dt; h.z += h.vz * dt; h.life -= dt; h.g.position.set(h.x, Math.max(h.y, height(h.x, h.z) + .5), h.z);
      if (Math.hypot(h.x - P.x, h.z - P.z) < .75 && hurt(h.dmg, h.src, h)) h.life = 0;
      eachAlly(h, c => h.life > 0 && Math.hypot(h.x - c.x, h.z - c.z) < .7); if (h.met) h.life = 0; if (h.life <= 0) h.dead = 1;
    } else if (h.k === 'ring') {
      h.r += h.v * dt; h.m.scale.setScalar(h.r); h.m.material.opacity = .85 * (1 - h.r / h.max);
      if (!h.met1 && Math.abs(Math.hypot(P.x - h.x, P.z - h.z) - h.r * .93) < .7) { if (hurt(h.dmg, h.src, h)) h.met1 = 1; }
      eachAlly(h, c => Math.abs(Math.hypot(c.x - h.x, c.z - h.z) - h.r * .93) < .5); if (h.r > h.max) h.dead = 1;
    } else {
      h.t -= dt; const f = clamp(1 - h.t / h.t0, 0, 1); h.m.scale.set(h.k === 'lane' ? h.sx : h.sx * f, h.r * f, 1);
      if (h.t <= 0) { h.dead = 1; if (inHaz(h, P.x, P.z)) hurt(h.dmg, h.src, h); eachAlly(h, c => inHaz(h, c.x, c.z, .2)); if (h.src?.k === 'knight') {
        const slam = h.k === 'circle', range = slam ? 0 : h.k === 'lane' ? 3 : 1.45;
        const x = h.x + Math.sin(h.a || 0)*range, z = h.z + Math.cos(h.a || 0)*range;
        burst(x,height(x,z)+(slam ? .18 : .82),z,slam?24:14,h.col,4,.08,3);
        if (slam) { waveRing(x,z,h.r,h.col); sfx.heavy(); if (dist(P,h)<6) shake=Math.max(shake,.16); }
      }
      if (h.big) { shake = Math.max(shake, .35); sfx.heavy(); burst(h.x + (h.k === 'circle' ? 0 : Math.sin(h.a) * 3), height(h.x, h.z) + .3, h.z + (h.k === 'circle' ? 0 : Math.cos(h.a) * 3), 16, h.col || ISLES[S.isle].path, 8, .2, 4); } }
    }
    if (h.dead) drop(h.g);
  }
  hazards = hazards.filter(h => !h.dead);
};

/* ---------- Player and partner ---------- */
const P = { x: 0, z: 40, y: 0, face: Math.PI, hp: 100, en: 100, link: 0, spd: 0, mv: null, mt: 0, inv: 0, dodge: 0, guard: 0, cds: [0, 0, 0, 0, 0], queue: 0, hop: 0, seen: 0 };
let healT = 0, hero, foes = [], boss = null, target = null, locked = false, state = 'title', yaw = 0, pitch = .2, near = null, respawn = 0;
const keys = {}, stick = { x: 0, y: 0 };
const PALS = window.MATES, online = () => !!PALS && PALS.on, live = () => online() && state === 'pause' && !going && !asleep && !partyResting, afar = e => online() && (e.folk ? !!e.by : !PALS.mine && !e.duel); // live: you are in a menu, but the world goes on because friends are in it.
// // net.js: playing with friends. afar: a friend runs this enemy, you only see it
const closest = (x, z) => online() ? PALS.closest(x, z) : Math.hypot(P.x - x, P.z - z), preyOf = e => online() ? PALS.prey(e, e.boss ? inLair : undefined) : e.hunter && !e.hunter.out && e.hunter.g.visible && !e.playerHit ? e.hunter : P; // the distance to the nearest player, and who an enemy is after
const inLair = o => cave && Math.hypot(o.x - ARENA.x, o.z - ARENA.z) < 19.5 && CAVES.clear(o, ARENA); // inside the boss chamber itself, not behind one of its walls
const fightOn = () => !!(boss && boss.awake) && inLair(P); // you are in a guardian's fight. A friend can have one going while you are elsewhere in the cave
const alive = () => duel ? (duel.hp > 0 ? [duel] : []) : [...foes.filter(e => e.hp > 0 && (!e.boss || fightOn())), ...WATCH.foes()], inReach = () => WILDS.aloft() && !P.jump ? [] : [...alive(), ...WATCH.marks()].filter(e => !P.jump || P.y - height(e.x, e.z) < 2.6); // inReach: also the people of the city, see guards.js
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (r, from = P) => { let b = null, bd = r; for (const e of alive()) { const d = dist(e, from) - e.rad; if (d < bd) { bd = d; b = e; } } return b; };
const collide = (o, rad) => {
  if (indoors()) return INDOORS.collide(o, rad);
  if (o.z > CAVES.NORTH) { if (CHESTS) CHESTS.push(o, rad); return CAVES.collide(o, rad); }
  if (joined()) { const q = Math.hypot(o.x, o.z); if (q < 200) CITY.collide(o, rad); if (q < 170) return; }
  WILDS.collide(o, rad); for (const s of solids) { const dx = o.x - s[0], dz = o.z - s[1], d = Math.hypot(dx, dz), m = s[2] + rad; if (d < m && d > .001) { o.x = s[0] + dx / d * m; o.z = s[1] + dz / d * m; } }
  const dx = o.x - F.x, dz = o.z - F.z, d = Math.hypot(dx, dz), e = edge(Math.atan2(dz, dx)) - 1.6; if (d <= e) return; const q = joined() ? Math.hypot(o.x, o.z) : 1e9; if (q <= 191) return;
  if (q - 191 < d - e) { o.x *= 191 / q; o.z *= 191 / q; } else { o.x = F.x + dx * e / d; o.z = F.z + dz * e / d; } // stay on the land, whichever part is closer
};
const keepRing = (o, rad, inside) => { const dx = o.x - ARENA.x, dz = o.z - ARENA.z, d = Math.hypot(dx, dz) || .01; if (inside ? d > rad : d < rad) { o.x = ARENA.x + dx / d * rad; o.z = ARENA.z + dz / d * rad; return true; } };
const fp = () => !!window.FPV && FPV.live, ahead = () => yaw + Math.PI; // first person: the hero always faces where you look
const inView = r => { let b = null, bd = 9; for (const e of alive()) { const d = dist(e, P); if (d - e.rad > r) continue; const a = Math.abs(angDiff(Math.atan2(e.x - P.x, e.z - P.z), ahead())); if (a < (touch ? 1.3 : .6) + Math.atan(e.rad / d) && a < bd) { bd = a; b = e; } } return b; };
const moveDir = () => {
  const x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, y = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - stick.y, l = Math.hypot(x, y);
  return l < .15 ? null : { a: Math.atan2(-Math.sin(yaw) * y + Math.cos(yaw) * x, -Math.cos(yaw) * y - Math.sin(yaw) * x), l: Math.min(1, l) };
};
const spent = () => { P.dry = 1; P.rest = STAM.dry; }; // out of breath: the long wait before stamina starts to return
const winded = () => { if (time < (P.tired || 0)) return; P.tired = time + .9; if (!P.dry) spent(); sfx.no(); };
// Third person is for walking around and looking at your hero. Fighting only happens through his eyes, and any hit brings you back there
// In combat: a duel, an awake boss, guards or enemies after him, or a hit taken in the last 4 seconds
const inCombat = () => !!duel || !!(fightOn() && boss.hp > 0) || WATCH.hot || P.seen < 4 || foes.some(e => e.aggro && e.hp > 0 && !!e.den === cave && dist(e, P) < 26);
const toThird = again => { if (window.FPV && FPV.on && inCombat()) { if (state === 'play' && !cine) { hud.warn('Can\'t go third person in combat', 2.5); if (!again) sfx.no(); } return false; } return true; };
const strolling = () => !!window.FPV && !FPV.on;
let toldT = -9; const noFight = () => { if (indoors()) { if (state === 'play' && time - toldT > 2.5) { toldT = time; say('No fighting in here.', 1.8); } return true; } if (!strolling()) return false; if (state === 'play' && !cine && time - toldT > 2.5) { toldT = time; say(touch ? 'Tap View to fight. Third person is just for walking.' : `Press ${KL('KeyV')} to fight. Third person is just for walking.`, 2.2); } return true; };
const caught = src => { // hit while strolling: straight back to first person, facing whoever did it
  setFP(true); if (src && src.x !== undefined && dist(src, P) > .05) { yaw = Math.atan2(P.x - src.x, P.z - src.z); P.face = ahead(); } };
// Sitting. P.sit: { bench, x, z, face, t, ox, oz }, where ox and oz are the spot he stands up on
const sitDown = () => {
  if (state !== 'play' || cine || duel || (boss && boss.awake) || P.mv || P.dodge > 0 || P.guard || P.hop > .05 || HIT.out > 0) return; const b = inTown() ? (indoors() ? INDOORS : CITY).seat(P) : null;
  P.sit = b ? { bench: 1, t: 0, x: b.x, z: b.z, face: b.face, ox: b.ox, oz: b.oz } : { t: 0, x: P.x, z: P.z, face: P.face, ox: P.x, oz: P.z }; P.spd = 0; P.want = 0; P.queue = 0; if (window.FPV) FPV.sheathe(true); sfx.step(); };
const riseUp = () => { const s = P.sit; if (!s) return; P.sit = null; if (s.bench && Math.hypot(P.x - s.x, P.z - s.z) < 1.2) { P.x = s.ox; P.z = s.oz; } P.pf = undefined; sfx.step(); };
const sitOrStand = () => P.sit ? riseUp() : sitDown();
const startMove = k => {
  const tire = STAM.cost[k] || 0; if (P.en < tire) { P.queue = 0; P.nope = time + 1.2; return winded(); } P.en -= tire;
  P.guard = 0; P.mv = MOVES[k]; P.key = k; P.mt = 0; P.bite = 0; P.done = 0; P.queue = 0; P.tagged = new Set(); trail = [];
  const near2 = k === 'art1' ? 11 : 5.5, e = locked && target ? target : fp() ? inView(near2) : nearest(near2), d = moveDir(); P.aim = e; if (window.FPV) FPV.sheathe(false, true); bared();
  const by = e || fp() ? null : WATCH.infront(d ? d.a : P.face); if (by) P.face = Math.atan2(by.x - P.x, by.z - P.z); else if (e) P.face = Math.atan2(e.x - P.x, e.z - P.z); else if (fp()) P.face = ahead(); else if (d) P.face = d.a;
  P.lv = P.mv.lunge; if (e && !P.mv.dash) P.lv = Math.min(P.lv, Math.max(0, (dist(e, P) - e.rad - 1) * 5));
  if (P.mv.safe) P.inv = Math.max(P.inv, P.mv.dur);
  { const x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x; P.look = (k === 's1' || k === 's2') && Math.abs(x) > .4 ? x > 0 ? 's2' : 's1' : k; } // looks only: stepping to a side cuts towards that side
  if (EDGE) EDGE.start(P.look, k === 'heavy' ? P.power || 0 : 0); sfx.swing(k);
};
// The moment a swing lands. Nobody there: it can still catch a tree, a rock or a wall, or cut the grass
const landed = (h, n, met) => { if (!EDGE || !fp()) return; EDGE.strike(P.key, n, P.power || 0); if (met || P.mv.dash || P.mv.leap || WILDS.aloft()) return; const a = P.face, t = h[0];
  for (const d of [.8, 1.2, 1.6, 2]) { const x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; if (!cave && !indoors() && !inTown() && Math.hypot(x - F.x, z - F.z) > edge(Math.atan2(z - F.z, x - F.x)) - 2.2) break; const o = { x, z, y: P.y }; collide(o, .06); if (Math.hypot(o.x - x, o.z - z) < .03) continue; const wood = !cave && !inTown(); EDGE.scrape(V().set(x - Math.sin(a) * .12, P.y + 1.48, z - Math.cos(a) * .12), wood ? 'wood' : 'stone', P.look, t); stop = Math.max(stop, .03); if (wood) { noise(.07, 700, .4); tone(150, .08, 'triangle', .22, 90); } else { noise(.06, 5200, .22); tone(1900, .14, 'triangle', .10, 1300); } return; }
  if (!cave && !indoors() && !inTown() && /^(s\d|heavy|art0)$/.test(P.key)) EDGE.mow(P.look, t); };
const slash = () => { if (noFight()) return; riseUp(); if (HIT.hold('slash')) return; if (state !== 'play' || P.dodge > 0) return; if (P.mv || time < (P.busy || 0)) { P.queue = 1; return; } startMove(P.combo > 0 && P.nextK ? P.nextK : 's1'); };
const art = i => { if (noFight()) return; riseUp();
  if (P.jump) { say('Skills only work on the ground.', 1.6); return sfx.no(); }
  if (S.skills[i] && HIT.hold(i)) return;
  if (state !== 'play' || P.dodge > 0 || (P.mv && P.mt < P.mv.dur * .45)) return; const A = ARTS[i];
  if (!S.skills[i]) { say(`You haven't learned ${A.name} yet. ${points() > 0 ? 'You have a skill point to spend' + (touch ? '.' : `, press ${KL('KeyK')}.`) : 'Level up to earn skill points.'}`, 2.5); return sfx.no(); }
  if (i === 4) { if (P.link < 100) return sfx.no(); const pals = online() ? PALS.beside(12) : 0; if (!standing().length && !pals || duel) { say(duel ? 'A duel is one on one. No Link Strikes.' : online() ? 'You need a friend close by for a Link Strike.' : party.length ? 'Your companions need a moment to recover first.' : 'You need a companion in your party for a Link Strike.', 2.5); return sfx.no(); } if (!nearest(9)) { say('Get closer to an enemy first.', 2); return; } P.link = 0; const e = target || nearest(9); standing().forEach((c, i) => { const a = Math.atan2(P.x - e.x, P.z - e.z) + [1.6, -1.6, 3.1][i], q = e.rad + 1.6; place(c, e.x + Math.sin(a) * q, e.z + Math.cos(a) * q, a + Math.PI); c.key = 'art0'; c.dur = c.at = 1; c.hit = null; c.roll = 0; burst(c.x, P.y + 1, c.z, 14, c.d.glow, 5); }); P.hp = Math.min(maxHp(), P.hp + maxHp() * linkHeal(S.skills[4])); banner('Link Strike', '', 1.1); startMove('link'); return; }
  if (P.cds[i] > 0) return sfx.no(); if (P.en < A.cost) return winded();
  P.en -= A.cost; P.cds[i] = cdOf(i); startMove('art' + i);
};
const useSlot = n => { // a key or a tap on the hotbar
  const i = S.bar[n]; if (SUPPLIES.is(i)) return supply(i); if (i !== null) return art(i); if (state !== 'play') return;
  say(touch ? 'This slot is empty. Fill it from your bag or the Skills page in the menu.' : `This slot is empty. Press ${KL('KeyI')} to add a potion or food, or ${KL('KeyK')} to add a skill.`, 2.8); sfx.no();
};
// The slash button. A click slashes when you let go; holding it charges a heavy attack that lands when you let go, or when your stamina runs out
const atkDown = src => { if (state !== 'play' || cine || P.hold || noFight() || teach('fight')) return; riseUp(); P.hold = { src, t: 0, c: -1 }; }; // c: seconds charged, -1 while it may still be a click
const atkUp = src => { const h = P.hold; if (!h || h.src !== src) return; P.hold = null; if (h.c < 0) slash(); else heavy(h.c); };
const heavy = c => { const k = P.power = clamp(c / HEAVY.full, 0, 1); startMove('heavy'); if (P.key !== 'heavy' || !P.mv) return; P.mv = Object.assign({}, MOVES.heavy, { hits: [[.27, 3.5, 2, lerp(HEAVY.lo, HEAVY.hi, k)]], wave: k >= 1 ? 3.5 : 0 }); P.mt = .12; };
const charge = dt => { const h = P.hold; if (!h) return; h.t += dt;
  if (P.want || P.dodge > 0 || HIT.out > 0 || (P.mv && h.c >= 0)) { if (h.c >= 0) P.hold = null; return; } // blocking, dodging, a skill or a hit breaks the charge
  if (h.c < 0) { if (h.t < HEAVY.start || P.mv || P.guard || time < (P.busy || 0)) return; if (P.en < HEAVY.base) { P.hold = null; return winded(); }
    P.en -= HEAVY.base; h.c = 0; P.queue = 0; if (window.FPV) FPV.sheathe(false, true); bared(); sfx.raise(); return; }
  const was = h.c; h.c += dt; P.en = Math.max(0, P.en - HEAVY.drain * dt); if (was < HEAVY.full && h.c >= HEAVY.full) tone(1250, .18, 'triangle', .09, 1900);
  if (h.c < HEAVY.full && Math.floor(h.c / .2) > Math.floor(was / .2)) tone(200 + 260 * h.c, .16, 'sine', .05, 260 + 330 * h.c);
  if (P.en <= 0) { P.hold = null; heavy(h.c); spent(); } };
const chargeBar = () => { const e = $('charge'), h = P.hold, k = h && h.c >= 0 && state === 'play' && !cine ? clamp(h.c / HEAVY.full, 0, 1) : -1; e.hidden = k < 0; if (k >= 0) { e.firstElementChild.style.width = k * 100 + '%'; e.classList.toggle('full', k >= 1); } };
const dodge = () => { if (noFight()) return; riseUp(); if (HIT.hold('dodge')) return; if (state !== 'play' || P.jump || P.dodge > 0 || (P.mv && P.mv.safe)) return; if (P.en < STAM.dodge) return winded(); P.en -= STAM.dodge; P.mv = null; P.guard = 0; P.dodge = .5; P.inv = Math.max(P.inv, .34); const d = moveDir(); P.da = d ? d.a : P.face + Math.PI; P.back = !d; if (d && !fp()) P.face = d.a; sfx.dodge(); burst(P.x, P.y + .2, P.z, 6, 0xfff6e4, 3, .12, 1); };
// Space jumps and nothing else. Dodging has its own key
// An attack lets go of you once its last blow has landed (a dash has none, so near its end). Jumping cuts the follow-through short
const loose = () => { const m = P.mv; return P.mt >= (m.hits.length ? m.hits[m.hits.length - 1][0] + .03 : m.dur * .7); };
const jump = () => { if (state !== 'play' || cine || indoors() || HIT.out > 0 || P.dodge > 0) return; const m = P.mv;
  if (m && !P.jump) { if (!loose()) { P.hopAsk = time + .5; return; } P.nextK = m.next; P.combo = .5; P.mv = null; P.queue = 0; P.hop = 0; } // pressed a moment early: kept until the blow lands
  P.hopAsk = 0; riseUp(); P.guard = 0; WILDS.leap(); };
// Blocking. P.want: the button is held, so the block comes back by itself after an attack, a dodge, a stagger or a cutscene. Pressing it cuts a swing short.
const PARRY = .26, raise = press => {
  if (press ? noFight() : strolling()) return; if (press) riseUp();
  if (P.guard || state !== 'play' || HIT.out > 0 || P.dodge > .2) return; const m = P.mv; if (m && (!press || m.safe || P.hop > .3)) return;
  if (m) { P.busy = time + (m.dur - P.mt) / HIT.rate(); P.nextK = m.next; P.combo = .5 + P.busy - time; P.mv = null; P.queue = 0; P.hop = 0; }
  P.dodge = 0; if (window.FPV) FPV.sheathe(false, true); P.guard = 1; P.gt = P.fresh && time - P.press < .2 ? time : -9; P.fresh = 0; sfx.raise();
};
const guardOn = v => { if (v) raise(true); else P.guard = 0; };
const block = v => { if (!v) { P.want = 0; P.guard = 0; HIT.free('guard'); return; } if (P.want) return; P.want = 1; P.fresh = !(time - P.press < .5); P.press = time; raise(true); }; // the button itself. Tapping it quickly doesn't parry
// Potions and food, see supplies.js: what it looks and sounds like when they work. A potion lights up once, a food glows softly for as long as it lasts
let fed = 0, bites = 0;
SUPPLIES.init({ get S() { return S; }, get hp() { return P.hp; }, get max() { return maxHp(); }, no: t => { sfx.no(); if (t) say(t, 2.5); },
  heal: (n, soft) => { const h = Math.max(0, Math.min(n, maxHp() - P.hp)); P.hp += h; if (!soft) return number(P.x, P.y + 2, P.z, '+' + Math.round(h), 'good');
    fed += h; if (h > 0) airy() ? AIR.rise(P.x, P.y, P.z, 4, 0x8dffb8, .55, 1.3) : burst(P.x, P.y + 1, P.z, 2, 0x9fffc0, 1.4, .07); if (++bites % 3 && SUPPLIES.meal && SUPPLIES.meal.left > 0) return; if (fed >= 1) number(P.x, P.y + 2, P.z, '+' + Math.round(fed), 'good soft'); fed = 0; },
  at: kind => { if (kind === 'food') { fed = bites = 0; tone(300, .09, 'triangle', .07, 220); tone(330, .09, 'triangle', .06, 240, .16); tone(290, .10, 'triangle', .05, 210, .34); } else { sfx.coin(); airy() ? (AIR.rise(P.x, P.y, P.z, 34, 0x8dffb8, .8, 2.2), AIR.ring(P.x, P.y, P.z, 1.6, 0x8dffb8, 1.4, .7)) : burst(P.x, P.y + 1, P.z, 14, 0x9fffc0, 3); } store(); } });
const supply = id => (state === 'play' || MENU.isOpen) && SUPPLIES.use(id);
const potTip = () => { // once per game: hurt, with a potion in the bag but none on the hotbar
  if (S.potTip || P.hp >= maxHp() * .4 || S.bar.some(i => SUPPLIES.is(i) && SUPPLIES.get(i).kind === 'potion')) return; const q = SUPPLIES.LIST.find(q => q.kind === 'potion' && SUPPLIES.count(S, q.id)); if (!q) return; S.potTip = 1; say(`Low health. ${touch ? 'Open your bag' : `Press ${KL('KeyI')} for your bag`} and drag a ${q.name} onto the hotbar.`, 5); };
const lockOn = () => { if (noFight()) return; if (locked) { locked = false; return; } target = nearest(24); locked = !!target; if (!locked) sfx.no(); };
const EDGE = window.BLADE; // blade.js: the light behind your sword, and what its hits look like
const HIT = window.HITS || { tick: () => false, hold: () => false, free() {}, land() {}, clear() {}, frame() {}, cam() {}, rate: () => 1, act: () => null, pitch: 0, roll: 0, daze: 0 }; // hits.js: push back, stagger and stun
const bite = src => { if (!src || src.duel || src.folk) return 1; const l = src.boss ? src.B.lvl : MOBLVL[S.isle]; return (src.boss ? 1 : 1 + BITE.base + BITE.step * l) * (1 + Math.min(BITE.most, BITE.gap * Math.max(0, l - S.lvl))); };
const hurt = (d, src, h) => { // true when the attack is used up
  if (state !== 'play' || P.inv > 0 || (src && !src.boss && !(h && h.k === 'shot') && WILDS.aloft())) return false; let held = false; // up on a ledge, blows from below miss
  if (P.guard && h?.k!=='spikes') {
    if (time - P.gt < PARRY) { sfx.clash(); if (EDGE) EDGE.clash(true); number(P.x, P.y + 2.2, P.z, 'Parry!', 'big'); if (!(EDGE && fp() && airy())) burst(P.x + Math.sin(P.face), P.y + 1.2, P.z + Math.cos(P.face), 18, 0xffe08a, 8); P.link = Math.min(100, P.link + 22); P.en = Math.min(maxEn(), P.en + 20); P.inv = .45; P.par = .5; stop = Math.max(stop, calm ? .04 : .12); if (!calm) slowT = .24; shake = Math.max(shake, .42); if (touch && navigator.vibrate) navigator.vibrate([45, 30, 20]);
      if (src && src.hp > 0) { addPoise(src, src.boss ? src.poiseM * .34 : 999); if (!(h && h.k === 'shot')) { src.fl = 1; src.fs = angDiff(Math.atan2(P.x - src.x, P.z - src.z), src.face); src.hard = src.boss ? 1.2 : 2; src.side = 1; if (!src.boss && !src.duel) { const a = Math.atan2(src.x - P.x, src.z - P.z); src.kx = Math.sin(a) * 9; src.kz = Math.cos(a) * 9; } } } return true; } // its own blow is thrown back at it
    held = true; if (window.BLOCK && BLOCK.hit(h, src, S.isle)) held = 'broken'; else d *= .35; // the blow that breaks the block hurts in full
  }
  d = Math.max(1, Math.round(d * bite(src) * (PALS && src && !src.duel ? PALS.force : 1) * (1 - guarded(gear().def)) * rand(1.1, .9))); P.hp -= d; P.inv = .5; P.seen = 0; shake = Math.max(shake, held === true ? .12 : .3); $('hurt').style.opacity = held === true ? .2 : .75; held === 'broken' ? sfx.shatter() : held ? sfx.block() : sfx.hurt(); if (held) { if (EDGE) EDGE.clash(false); const q = fp() ? 1.6 : .7; burst(P.x + Math.sin(P.face) * q, P.y + 1.3, P.z + Math.cos(P.face) * q, held === true ? 8 : 26, 0xcfeaff, held === true ? 5 : 8, fp() ? .035 : .09, 2); } number(P.x, P.y + 2, P.z, d, 'bad');
  P.fl = 1; riseUp(); if (strolling()) caught(src || h); HIT.land(h, src, held, src?.folk && WATCH.isGuard(src) ? 1.5 : 0); if (P.hp <= 0) { if (duel) { P.hp = 1; endDuel(false); } else { P.hp = 0; die(); } } return true;
};
let part = 1; // helping friends beat a guardian you have no fight left with gives a quarter of its experience and coins
const gain = (xp, coin) => {
  xp = Math.round(xp * part * (restedLeft() > 0 ? 1.05 : 1)); coin = Math.round(coin * part);
  const shut = sealed();
  S.xp += xp; S.coin += coin; sfx.coin();
  while (S.xp >= need()) { S.xp -= need(); S.lvl++;
    if (!S.tutorials.firstSkill && !S.skills.some(n => n > 0) && !S.traits.some(n => n > 0)) S.tutorials.skillPending = true;
    P.hp = maxHp(); P.en = maxEn(); sfx.level(); burst(P.x, P.y + 1, P.z, 40, 0xffe08a, 7, .15, 4); if (airy()) { AIR.pillar(P.x, P.y, P.z, 1.5, 9, 0xffb84a, 1.7, fp() ? .5 : 1); AIR.ring(P.x, P.y, P.z, 5, 0xffb84a, fp() ? .8 : 1.6, 1); AIR.rise(P.x, P.y, P.z, 46, 0xffdc8a, 1.3, 3); } banner('Level ' + S.lvl, spendable() ? 'You earned a skill point' + (touch ? '' : `. Press ${KL('KeyK')} to spend it`) : 'Stronger and fully healed', 3.2); drawArts(); }
  if (shut && !sealed()) { sfx.parry(); talk(`Level ${S.lvl}! The boss chamber is open now. ` + (found() ? ISLES[S.isle].boss.name + ' is waiting in the cave.' : denClue() + '.'), 7); }
  store();
};
const addPoise = (e, n) => { if (afar(e)) return PALS.poise(e, n); if (e.stag > 0 || e.hp <= 0 || e.shift > 0) return; e.poise += n; if (e.poise >= e.poiseM) { e.poise = 0; e.stag = e.boss ? 4 : 2.6; e.yell = null; e.wind = 0; e.charge = 0; e.then = null; clearHaz(e); number(e.x, e.y + e.tall, e.z, 'Stance broken', 'big'); if (e.boss) { e.yell = null; cry(e, 'stag'); e.plan = []; e.next = []; e.chain = 0; talk(BOSSES.broken(e) ? 'Its guard is broken. Hit it now!' : 'Its stance is broken. Hit it now!', 3); } } };
const damage = (e, mult, from, heavy) => {
  if (e.hunterNPC || e.hp <= 0 || (e.folk || !e.k && !e.boss) && !WATCH.struck(e, from)) return; let block = false; if (from === P) { const k = P.key === 'link' ? 4 : /^art\d$/.test(P.key) ? +P.key[3] : -1; if (k >= 0) mult *= power(S.skills[k] || 1); }
  if (e.F && e.F.shield && !heavy && e.stag <= 0 && e.wind <= 0 && Math.abs(angDiff(Math.atan2(from.x - e.x, from.z - e.z), e.face)) < 1.1) { mult *= .3; block = true; if (from === P) { number(e.x, e.y + e.tall + .3, e.z, 'Blocked'); tone(520, .12, 'square', .07, 300); } }
  const crit = Math.random() < (from === P ? critical() : .12); let d = Math.max(1, Math.round((from.hunterNPC ? 8 + 1.6 * from.lvl : atk()) * mult * rand(1.12, .9) * (crit ? 1.6 : 1) * (e.stag > 0 ? 1.5 : 1)));
  if (e.B) d = BOSSES.take(e, d); if (!d) { if (from === P && time > (e.no || 0)) { e.no = time + .5; number(e.x, e.y + e.tall * .8, e.z, 'Immune'); tone(520, .12, 'square', .07, 300); } return; }
  if (e.folk && !afar(e)) d = WATCH.limitDamage(e, d);
  if (!d) return;
  if (!from.hunterNPC) e.playerHit = true;
  e.hunterKill = !!from.hunterNPC && !e.playerHit;
  const far = afar(e); if (far) PALS.hit(e, d, heavy, block); // counted by the friend who runs it, and shown here at once
  e.hp -= d; e.flash = .12; e.aggro = 1; e.fl = 1; e.fs = angDiff(Math.atan2(from.x - e.x, from.z - e.z), e.face); { const slam = from === P && P.key === 'heavy'; number(e.x, e.y + e.tall * .8, e.z, d, slam ? 'hvy' : crit || heavy ? 'big' : '', slam ? P.power || 0 : 0); } if (FX) { const at = FX.hit(e, from, heavy || crit, from === P ? P.look || P.key : '', !e.folk && !block && (!from.d || from.d.weapon !== 'hammer')); if (at && from === P && EDGE && P.mv) EDGE.land(at, e, P.look || P.key, P.mt, heavy || crit, block); } else burst(lerp(e.x, from.x, .3), e.y + e.tall * .5, lerp(e.z, from.z, .3), heavy ? 12 : 6, crit ? 0xffe08a : 0xffffff, 6);
  if (from === P) { sfx.hit(heavy, e.hp <= 0); const multi = P.key === 'art2' || P.key === 'link', k = P.key === 'heavy' ? 1 + (P.power || 0) : heavy ? 1.35 : crit ? 1.2 : 1; stop = Math.max(stop, calm ? .04 : e.hp <= 0 ? .13 : multi ? .035 : .05 * k); shake = Math.max(shake, .22 * k); P.bite = multi ? .015 : .025 * k; e.hard = k; e.side = /^(s1|art0|art1)$/.test(P.look || P.key) ? 1 : P.look === 's2' ? -1 : 0; if (touch && navigator.vibrate) navigator.vibrate(heavy ? 40 : 18); P.link = Math.min(100, P.link + (P.key === 'link' ? 0 : 3.2)); }
  if (e.hp > 0 && !e.duel && !block && (!e.boss || e.wind <= 0) && time > (e.ow || 0) && Math.random() < (heavy || crit ? .8 : e.boss ? .3 : .55)) { e.ow = time + (e.boss ? 1.6 : .6); cry(e, 'hurt'); }
  if (far) { if (e.hp > 0) return; if (e.boss || e.F && e.F.rise && !e.rose) { e.hp = 1; return; } e.mine = from === P; return kill(e); }
  addPoise(e, (heavy ? 17 : 9) * (from === P ? 1 : .5));
  if (!e.boss) { const a = Math.atan2(e.x - from.x, e.z - from.z); const v = e.folk ? 0 : from === P ? heavy ? 11 : 6.5 : heavy ? 8 : 4; e.kx = Math.sin(a) * v; e.kz = Math.cos(a) * v; }
  if (e.hp <= 0 && e.F && e.F.rise && !e.rose && !heavy) { // a light finishing blow only scatters the bones
    e.rose = 1; e.hp = Math.ceil(e.max * .35); e.down = e.stag = 1.7; e.poise = 0; e.wind = 0; e.then = null; clearHaz(e); number(e.x, e.y + 1.6, e.z, 'Rising again'); burst(e.x, e.y + 1, e.z, 16, 0xf2ead6, 5, .15);
  }
  if (e.B) BOSSES.after(e); if (e.hp <= 0) { e.mine = from === P; kill(e); }
};
const struck = (e, d, heavy, block, q) => { // a friend's hit on an enemy you run
  if (e.hp <= 0) return; if (e.B) d = BOSSES.room(e, d); if (e.folk) d = WATCH.limitDamage(e, d); if (!(d > 0)) return; e.hp -= d; e.flash = .12; e.aggro = 1; e.fl = 1; e.fs = angDiff(Math.atan2(q.x - e.x, q.z - e.z), e.face); if (dist(e, P) < 40) { number(e.x, e.y + e.tall * .8, e.z, d, 'soft'); if (FX) FX.hit(e, q, heavy, 's1', !e.folk && !block); }
  addPoise(e, heavy ? 17 : 9); if (!e.boss) { const a = Math.atan2(e.x - q.x, e.z - q.z), v = e.folk ? 0 : heavy ? 11 : 6.5; e.kx = Math.sin(a) * v; e.kz = Math.cos(a) * v; }
  if (e.hp <= 0 && e.F && e.F.rise && !e.rose && !heavy) { e.rose = 1; e.hp = Math.ceil(e.max * .35); e.down = e.stag = 1.7; e.poise = 0; e.wind = 0; e.then = null; clearHaz(e); }
  if (e.B) BOSSES.after(e); if (e.hp <= 0) kill(e); };
let fellT = -99; const kill = e => {
  if (e.duel) return endDuel(true); if (e.folk) return WATCH.fell(e); if (e.slain) return; e.slain = 1; if (e.boss) fellT = time; if (online() && !afar(e)) PALS.killed(e);
  if (!e.boss) cry(e, 'death'); clearHaz(e); e.wind = 0; e.deadT = e.dead0 = e.boss ? 3 : 1.15; e.fall = Math.random() < .5 ? -1 : 1; if (e.boss || !FX) burst(e.x, e.y + e.tall * .5, e.z, e.boss ? 90 : 22, e.col, e.boss ? 13 : 7, e.boss ? .3 : .17, 4); if (airy() && (e.boss || !FX)) { const y = e.y + e.tall * .5; AIR.shards(e.x, y, e.z, e.boss ? 150 : 34, 0x8fe0ff, e.boss ? 9 : 4.5, e.boss ? .24 : .12); if (e.boss) { AIR.pillar(e.x, e.y, e.z, 3.4, 26, e.B.glow, 2.6, 1.5); AIR.ring(e.x, e.y, e.z, 13, e.B.glow, 3, 1.1); } } if (target === e) { target = null; locked = false; }
  const i = S.isle;
  if (e.packId!==undefined && !online())record.dead.push(e.packId);
  if(e.boss){
    record.done=true;record.rewardTier=run.tier;
    waitingForBoss=false;
    for(const c of party)if(c.out)c.out=.001;
  }
  if (e.boss) { foes.forEach(o => { if (o.called && o.hp > 0) { o.hp = 0; kill(o); } }); sfx.level(); shake = .8; cry(e, 'death'); const again = S.open > i, last = again && e.rerun && !S.hard[i] && S.chests.includes(i); /* each guardian fills your chest twice: the first time, and in the harder fight */ if (last) { S.hard[i] = 1; if (CHESTS) CHESTS.refill(i); store(); } else if (again) part = .25; if (S.open < i + 1) S.open = i + 1; if (i === 3) S.won = true; clearHaz(); play('fall', e, 3); gain(Math.round(EXP.boss * SCALE[i]*(1+.2*run.tier)), Math.round(70 * SCALE[i]*(1+.4*run.tier))); P.cheer = 2; party.forEach(c => { c.cheer = 2.4; }); part = 1; banner(run.rarity+' dungeon cleared · '+e.name, last ? 'Its treasure chest is full one last time' : again ? S.hard[i] ? 'You already have both of its treasures' : 'You helped bring it down' : i < 3 ? 'The way to ' + ISLES[i + 1].name + ' is open' : 'The last knot is cut', 4.5); portal.visible = true; gate.visible = false; }
  else if (!e.hunterKill && (!online() || dist(e, P) < 70)) { if (e.k === 'knight') S.knightKills = (S.knightKills || 0) + 1; else S.kills[i]++; gain(Math.round(EXP.foe * SCALE[i]), Math.round(PAY[i] * rand(1.3, .7))); }
};
// Keep the knockout through a host change, even if the boss mesh is rebuilt.
let waitingForBoss=false, emptyArenaTime=0;
function updateBossWait(dt){
  if(state!=='dead'){waitingForBoss=false;return;}
  if(waitingForBoss){
    emptyArenaTime=online() && PALS.arenaSurvivor(ARENA,19.5) ? 0 : emptyArenaTime+dt;
    if(!online() || emptyArenaTime>=1.25)waitingForBoss=false;
  }
  const button=$('bossRespawn');
  if(button && button.disabled!==waitingForBoss){
    button.disabled=waitingForBoss;
    button.textContent=waitingForBoss?'Waiting for the party':'Get back up';
    $('bossWaitNote').hidden=!waitingForBoss;
    if(!waitingForBoss)button.focus();
  }
}
const die = () => {
  waitingForBoss=online() && cave && fightOn() && boss.hp>0;
  emptyArenaTime=0;
  const caught = WATCH.hot; SUPPLIES.reset(); state = 'dead'; if (boss && boss.awake) { boss.yell = null; cry(boss, 'roar'); } P.ko = .001; P.mv = null; P.guard = 0; unlock(); if (window.FPV) FPV.whole(); if (FX) FX.faint(hero); const lost = Math.round(S.coin * .15); S.coin -= lost; store(); setTimeout(() => showPanel(caught ? 'The guards stopped you' : 'Thread snapped', `<p>${caught ? 'You wake up inside the south gate, with a warning to behave.' : party.length ? names() + ' pulled you back to camp.' : 'You wake up beside the campfire.'} You dropped ${lost} coins, but kept your level and gear.</p><p id="bossWaitNote" ${waitingForBoss?'':'hidden'}>Your party is still fighting. You can respawn when the boss falls or the whole party goes down.</p><button id="bossRespawn" class="go" data-a="revive" ${waitingForBoss?'disabled':''}>${waitingForBoss?'Waiting for the party':'Get back up'}</button>`), FX ? 2300 : 700); };

/* ---------- Enemies ---------- */
const bar = (g, y) => { const b = group(g, 0, y, 0), f = m => new T.Mesh(G('plane', () => new T.PlaneGeometry(1, 1)), new T.MeshBasicMaterial({ color: m, fog: false })); const a = f(0xa9c6ea), c = f(0xe0201a); a.scale.set(1.3, .15, 1); c.scale.set(1.24, .09, 1); c.position.z = .01; b.add(a, c); b.visible = false; return { b, c }; };
const ME = P, GATEFOES = [[14, 188], [38, 196], [14, 216], [44, 222]]; // floor 1: always a few in sight of the city gate
const openSpot = () => { const a = rand(6.283), d = Math.sqrt(Math.random()) * edge(a) * .9; return [F.x + Math.cos(a) * d, F.z + Math.sin(a) * d]; };
const nearSpot = () => { const P = PALS ? PALS.pick(ME) : ME; // the floors are wide, so enemies keep to the woods around you
  const gate = joined() && Math.hypot(P.x, P.z) < 215, a = rand(6.283), l = Math.random() < .4 ? WILDS.haunts(P.x, P.z) : [], o = l.length ? pick(l) : null, d = o ? o.r + rand(15, 4) : Math.sqrt(rand(115 * 115, 26 * 26)), x = (o ? o.x : gate ? 0 : P.x) + Math.cos(a) * d, z = (o ? o.z : gate ? 262 : P.z) + Math.sin(a) * d; return inland(x, z) > 5 && WILDS.open(x, z, .8) && WILDS.slope(x, z) < .7 && (!o || Math.hypot(x - P.x, z - P.z) > 24) ? [x, z] : null; }; // some of them keep to the places people left behind
const roomy = (x, z, inDen, gap) => !foes.some(f => f.hp > 0 && !f.boss && !f.duel && !!f.den === inDen && (Math.hypot(f.hx - x, f.hz - z) < gap || Math.hypot(f.x - x, f.z - z) < gap * .7)) && (inDen || !joined() || !GATEFOES.some(p => Math.hypot(p[0] - x, p[1] - z) < gap)); // nobody else lives this close
// Wolves, lizards and skeletons have rigid, individually animated limbs.
// Reuse one draw per part across distant idle creatures. Leave combatants,
// death effects, bars, skinned boars and all gameplay on the original rigs.
let fieldBatch = null;
const rigParts = body => {
  const parts = [];
  body.traverse(o => { if (o.isMesh) parts.push(o); });
  return parts;
};
const clearFieldBatch = () => {
  if (!fieldBatch) return;
  const root = fieldBatch.root;
  root.removeFromParent();
  for (const mesh of root.children) mesh.dispose();
  drop(root);
  fieldBatch = null;
};
const makeFieldBatch = (kind, tint) => {
  const root = new T.Group();
  const saved = sculpt.light;
  let source;
  try {
    sculpt.light = true;
    source = makeFoe(kind, tint, true);
  } finally { sculpt.light = saved; }
  for (const part of rigParts(source.b)) {
    const mesh = new T.InstancedMesh(part.geometry, part.material, FIELD);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = part.castShadow;
    mesh.receiveShadow = part.receiveShadow;
    mesh.userData.noFar = true;
    mesh.count = 0;
    root.add(mesh);
  }
  root.visible = false;
  scene.add(root);
  return { kind, tint, root };
};
const batchDistant = (eye, hidden) => {
  if (!fieldBatch) return;
  const { root } = fieldBatch, parts = root.children;
  let n = 0;
  for (const e of foes) {
    if (!e.rigParts || !e.g.visible || !e.b.visible || e.hp !== e.max || e.hunter || e.aggro ||
        e.flash || e.lit || e.charge || e.wind || e.stag || e.alert || n >= FIELD) continue;
    const d = e.g.position.distanceToSquared(eye);
    e.distant = d > (e.distant ? 32*32 : 36*36);
    if (!e.distant) continue;
    e.g.updateMatrixWorld(true);
    for (let j = 0; j < parts.length; j++) parts[j].setMatrixAt(n, e.rigParts[j].matrixWorld);
    e.b.visible = false;
    hidden.push(e.b);
    n++;
  }
  if (!n) return;
  for (const mesh of parts) {
    mesh.count = n;
    mesh.instanceMatrix.updateRange.count = n * 16;
    mesh.instanceMatrix.needsUpdate = true;
  }
  root.visible = true;
  return root;
};
const birth = (k, x, z, inDen) => { // one ordinary enemy, standing at its home
  const FO = FOES[k], tint = ISLES[S.isle].tint[Math.max(0, ISLES[S.isle].foes.indexOf(k))]; if (!FO) return null; const f = makeFoe(k, tint), {hp,dmg} = mobStats(FO,S.isle); scene.add(f.g); const tall = FO.tall || (k === 'golem' ? 2.9 : k === 'wisp' ? 2.5 : 1.9);
  f.g.updateMatrixWorld = updateActiveRig;
  if (!inDen && ['wolf','lizard','bones'].includes(k)) {
    fieldBatch ||= makeFieldBatch(k, tint);
    if (fieldBatch.kind === k && fieldBatch.tint === tint) {
      const parts = rigParts(f.b);
      if (parts.length === fieldBatch.root.children.length) f.rigParts = parts;
    }
  }
  foes.push(Object.assign(f, { k, F: FO, name: FO.name, x, z, hx: x, hz: z, den: inDen, y: 0, hp, max: hp, dmg, rad: FO.rad, tall, poise: 0, poiseM: FO.poise, stag: 0, wind: 0, cd: rand(2), face: rand(6), kx: 0, kz: 0, col: tint, t: rand(9), bar: bar(f.g, tall + .35), flash: 0 })); return f; };
const spawnFoe = (inDen = false) => {
  const I = ISLES[S.isle], cnt = I.foes.map(q => foes.filter(f => f.k === q).length), n = cnt.indexOf(Math.min(...cnt)), k = inDen && S.isle === 0 ? "knight" : I.foes[n], FO = FOES[k], g = !inDen && joined() && GATEFOES.find(p => !foes.some(f => f.hp > 0 && f.hx === p[0] && f.hz === p[1]) && closest(p[0], p[1]) > 22);
  for (let q = 0; q < 90; q++) {
    let x, z; if (g) [x, z] = g; else if (inDen) { const o = CAVES.rooms()[foes.filter(f => f.den && !f.boss).length % 2], a = rand(6.283), d = rand(o.r - 3); x = o.x + Math.cos(a) * d; z = o.z + Math.sin(a) * d; } else { const o = nearSpot(); if (!o) continue; [x, z] = o; }
    if (!g && !inDen && (Math.hypot(x - CAMP.x, z - CAMP.z) < 17 || Math.hypot(x - MOUTH.x, z - MOUTH.z) < 16 || (joined() && Math.hypot(x, z) < 200)) || closest(x, z) < 14) continue;
    if (!g && !roomy(x, z, inDen, inDen ? SPREAD.den * (1 - q / 100) : SPREAD.field)) continue; // no room left: try again later, further on
    return birth(k, x, z, inDen);
  }
};
const spawnBoss = (hard = false, synced = false) => { // hard: the second fight, see HARD in bosses.js
  const i = S.isle, I = ISLES[i].boss, H = BOSSES.HARD, B = hard ? { ...I, lvl: I.lvl + H.lvl, hp: I.hp * H.hp } : I, BO = BOSSES.spec(i), f = makeBoss(B); scene.add(f.g);
  boss = Object.assign(f, { boss: true, den: true, rerun: hard, B, name: B.name, x: ARENA.x, z: ARENA.z - 4, y: 0, hp: Math.round(B.hp * BO.hp), max: Math.round(B.hp * BO.hp), dmg: 17 * HURT[i] * BO.dmg * (hard ? H.dmg : 1), rad: 1.9, tall: 6, poise: 0, poiseM: 380 + i * 110, stag: 0, wind: 0, cd: 2, face: 0, kx: 0, kz: 0, col: B.glow, t: 0, flash: 0, n: 0, awake: false }); boss.hp=boss.max=Math.round(boss.max*(1+.1*run.tier)); BOSSES.setup(boss, i); foes.push(boss);
  // The opening escort replaces the old second-phase summons. Remote peers
  // receive these as normal enemies in the host's snapshot.
  if (i === 0 && !synced) for (const side of [-1, 1]) {
    const x = boss.x + side * 3.9, z = boss.z + 1.3;
    const guard = birth('knight', x, z, true);
    guard.called = 1;
    guard.g.position.set(x, height(x,z), z);
    guard.face = -side * .2;
    guard.cd = side < 0 ? 1 : 1.65;
  }
};
const rematch = async () => { // from the emptied chest: the guardian you have beaten comes back, once, and harder
  if (going || !cave || boss || S.open <= S.isle || S.hard[S.isle]) return; if (online() && !PALS.mine) { CHESTS.hide(); resume(); return PALS.recall(); } going = true; const c = $('going'), name = ISLES[S.isle].boss.name; state = 'pause'; unlock(); c.textContent = name + ' is returning'; c.style.visibility = 'visible'; c.style.opacity = 1; await pauseFor(220);
  try { CHESTS.hide(); spawnBoss(true); portal.visible = false; moveTo(ARENA.x, ARENA.z + 9, Math.PI); await loaded(); await ready(); resume(); } finally { going = false; c.style.opacity = 0; setTimeout(() => { if (!going) c.style.visibility = 'hidden'; }, 160); }
};
const callFoes = (e, n) => { // regular enemies that join a guardian's fight and fall with it
  for (let k = 0; k < n; k++) { const was = foes.length; spawnFoe(true); if (foes.length === was) continue; const f = foes[was], a = Math.atan2(P.x - e.x, P.z - e.z) + (k % 2 ? 1 : -1) * (1.5 + (k >> 1) * .5); f.x = f.hx = ARENA.x + Math.sin(a) * 13; f.z = f.hz = ARENA.z + Math.cos(a) * 13; f.called = 1; f.aggro = 1; f.cd = 1.4 + k * .5; f.g.position.set(f.x, height(f.x, f.z), f.z); burst(f.x, height(f.x, f.z) + 1, f.z, 18, e.B.glow, 5); waveRing(f.x, f.z, 2.6, e.B.glow); }
};
let preyNow = null; BOSSES.init({ get P() { return preyNow || P; }, me: P, hazard: h => hazard(h), clear: e => clearHaz(e), burst: (...a) => burst(...a), wave: (...a) => waveRing(...a), shake: v => { shake = Math.max(shake, v); }, cry: (e, k) => cry(e, k), heavy: () => sfx.heavy(), banner: (...a) => banner(...a), say: (t, s) => talk(t, s), call: callFoes,
  drop: () => { const id = SUPPLIES.prize(S, S.isle), q = SUPPLIES.get(id), c = Math.round(q.cost / 2), got = SUPPLIES.add(S, id); if (!got) S.coin += c; sfx.coin(); number(P.x, P.y + 2.3, P.z, got ? q.name + ' +1' : `+${c} coins`, 'good'); burst(P.x, P.y + 1, P.z, 14, 0x9fffc0, 3); } });
const focus = e => { // who an enemy goes for: you, or now and then a companion standing close to it. Chosen again after every attack
  if (e.pick && e.wind <= 0 && !e.charge) { e.pick = 0; const near = duel ? [] : standing().filter(c => dist(c, e) < e.rad + 6); e.eye = near.length && Math.random() < .4 ? near[Math.random() * near.length | 0] : null; }
  if (e.eye && (duel || e.eye.out || !party.includes(e.eye) || dist(e.eye, e) > e.rad + 9)) e.eye = null; return e.eye || preyOf(e);
};
const bossMove = e => { const P = preyOf(e);
  const rage = !!e.raged, q = BOSSES.speed(e), mv = BOSSES.pick(e), foe = focus(e), a = e.face = Math.atan2(foe.x - e.x, foe.z - e.z), H = o => hazard(Object.assign({ x: e.x, z: e.z, a, src: e, dmg: e.dmg, big: 1 }, o)); let w = 1.05 * q; e.mv = mv;
  if (mv === 'slam') H({ k: 'circle', r: 6.2, t: w });
  if (mv === 'sweep') H({ k: 'cone', r: 9.5, half: 1.05, t: w });
  if (mv === 'slam3') for (let i = 0; i < 3; i++) H({ k: 'circle', x: e.x + Math.sin(a) * (3 + i * 4), z: e.z + Math.cos(a) * (3 + i * 4), r: 3.3, t: w + i * .28 });
  if (mv === 'rain') { const n = rage ? 9 : 6; for (let i = 0; i < n; i++) H({ k: 'circle', x: P.x + (i ? rand(8, -8) : 0), z: P.z + (i ? rand(8, -8) : 0), r: 2.6, t: w + i * .16, dmg: e.dmg * .8 }); }
  if (mv === 'charge') { const r = 15; H({ k: 'lane', w: 1.9, r, t: w, dmg: e.dmg * 1.2 }); e.charge = { a, t: w, d: .38, v: 30 }; }
  if (mv === 'fan') e.then = () => { const n = rage ? 9 : 6; for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * .24; hazard({ k: 'shot', x: e.x + Math.sin(b) * 2, z: e.z + Math.cos(b) * 2, vx: Math.sin(b) * 11, vz: Math.cos(b) * 11, src: e, dmg: e.dmg * .7, col: e.B.glow, s: .45 }); } };
  if (mv === 'ring') e.then = () => { for (let i = 0; i < (rage ? 2 : 1); i++) hazard({ k: 'ring', x: e.x, z: e.z, v: 11 - i * 4, max: 22, src: e, dmg: e.dmg * .8 }); sfx.heavy(); shake = .4; };
  e.yell = (mv === 'slam3' ? [0, .28, .56] : [0]).map(q => [w + q - .06, 'atk']); if (Math.random() < .55) e.yell.unshift([.05, 'growl']); // a snarl while winding up, a grunt with every blow
  BOSSES.more(e, mv, a, w); e.wind = w; e.w0 = w; e.cd = w + BOSSES.spend(e);
};
const flashTick = (e, dt) => {
  if (e.flash > 0 || e.lit) { e.flash -= dt; const on = e.flash > 0; if (on !== e.lit) { e.lit = on; e.mats.forEach(m => { if (m.userData.e === undefined) { m.userData.e = m.emissive.getHex(); m.userData.i = m.emissiveIntensity; } m.emissive.setHex(on ? 0xffffff : m.userData.e); m.emissiveIntensity = on ? (FX ? e.k === 'boar' ? .07 : .16 : .55) : m.userData.i; }); } }
};
const FIELD = 26; // enemies on the open land
const rouse = e => { // a guardian notices somebody
  const by = inLair(P) && state !== 'dead' && !live(); e.awake = true; if (by) { riseUp(); if (strolling()) setFP(true); } if (!afar(e)) BOSSES.wake(e, standing().length); // friends count in net.js (MORE)
  if (by || inLair(P)) { banner(e.name, 'Level ' + e.B.lvl + (e.rerun ? ', back for one last fight' : ' guardian of ' + ISLES[S.isle].name), 3.2); sfx.heavy(); } e.cd = 1.2; e.yell = [[.55, 'roar']]; if (by && state === 'play') play('boss', e, 3.4, () => { yaw = Math.atan2(P.x - e.x, P.z - e.z); shake = .4; sfx.heavy(); }); };
const MOB_EXTRA_RECOVERY = 1.25, MOB_ATTACK_GAP = .85, LIZARD_FOLLOW_UP = .9;
const nextMobAttack = new WeakMap();
let mobCombatTime = 0;
const tickFoes = dt => {
  mobCombatTime += dt;
  for (const e of foes) {
    if (e.duel) { tickDuelist(e, dt); continue; }
    { const on = !!e.den === cave && (e.hp <= 0 || closest(e.x, e.z) < 150); if (e.g.visible !== on) e.g.visible = on; if (!on) { if (e.hp > 0) { e.aggro = 0; continue; } } } // the other place, or too far off to see
    if (e.hp <= 0 && e.after) e.after(dt); // let flying rocks and dust settle
    if (e.hp <= 0 && FX) { if (FX.die(e, dt)) { e.deadT = 0; drop(e.g); } continue; } // every enemy topples, turns to glass and shatters
    if (e.hp <= 0) { // topple with a bounce, lie still, then come apart into motes
      e.deadT -= dt; const p = 1 - e.deadT / e.dead0, f = clamp(p / (e.boss ? .42 : .38), 0, 1), q = f * f * (1 + .12 * Math.sin(f * Math.PI)), gone = clamp((p - .68) / .32, 0, 1); if (e.bar) e.bar.b.visible = false; flashTick(e, dt);
      if (e.boss) e.b.rotation.x = q * 1.45; else if (e.k === 'bones') { e.b.scale.y = Math.max(.1, 1 - q); e.b.rotation.y = q * 1.2; } else e.b.rotation.z = q * 1.5 * e.fall; if (e.k !== 'bones') e.b.position.y = q * (e.boss ? .5 : e.k === 'boar' && BOAR ? .55 : e.rad * .35);
      if (f >= 1 && !e.thud) { e.thud = 1; dust(e.x, e.z, e.boss ? 40 : 9); if (e.boss) { shake = .7; sfx.heavy(); } } if (gone > 0 && Math.random() < dt * (e.boss ? 90 : 40)) burst(e.x + rand(e.rad, -e.rad), e.y + .4, e.z + rand(e.rad, -e.rad), 1, e.col, 1.5, .11, 3); e.g.scale.setScalar(Math.max(.01, 1 - gone * gone)); if (e.deadT <= 0) drop(e.g); continue;
    }
    if (duel) { e.aggro = 0; e.cd = Math.max(e.cd, .8); const x = e.x - duelC.x, z = e.z - duelC.z, q = Math.hypot(x, z) || .1; if (q < 15) { e.x += x / q * dt * 9; e.z += z / q * dt * 9; } }
    if (e.yell) e.yell = e.yell.filter(q => { if ((q[0] -= dt) > 0) return true; cry(e, q[1]); if (online()) PALS.cried(e, q[1]); return false; });
    e.t += dt; let mv = 0; if (afar(e)) mv = PALS.follow(e, dt); else { const P = preyOf(e), d = dist(e, P); e.cd -= dt; if (e.boss) { preyNow = P; BOSSES.tick(e, dt); }
    if(e.den && run.packs[e.packId]?.roomId===3 &&
       (P.z>CAVES.CAVE_Z+run.pit.north || P.z<CAVES.CAVE_Z+run.pits[1].south || P.y<-.25)){
      e.aggro=0;e.cd=.75;e.wind=0;e.charge=0;e.then=null;
    } else if (e.called && e.k === 'knight' && boss && !boss.awake) {
      e.aggro = 0; e.cd = e.hx < ARENA.x ? 1 : 1.65;
    } else if (e.boss && !e.awake) { if (d < 15 && inLair(P) && (state === 'play' || live() && P !== ME)) rouse(e); }
    else if (e.boss && !inLair(P)) { e.cd = Math.max(e.cd, .75); e.wind = 0; e.charge = 0; e.then = null; } // nobody left in the chamber: it waits there
    else if (e.stag > 0) { e.stag -= dt; if (e.stag <= 0) e.cd = Math.max(e.cd, .6); }
    else if (e.charge && e.wind <= 0) { if (!e.charge.d0) e.charge.d0 = e.charge.d; e.charge.d -= dt; e.x += Math.sin(e.charge.a) * e.charge.v * dt; e.z += Math.cos(e.charge.a) * e.charge.v * dt; if (Math.random() < dt * 30) dust(e.x, e.z, 2); if (e.charge.d <= 0) { e.charge = 0; e.rel = 1; if (e.k === 'boar' && BOAR) { e.hold = BOAR.HOLD; e.cd = Math.max(e.cd, BOAR.HOLD + .15); } } }
    else if (e.hold > 0) e.hold -= dt; // the boar plants its feet and rips upward with its tusks
    else if (e.wind > 0) { e.wind -= dt; if (e.wind <= 0 && e.k === 'boar' && BOAR) BOAR.slam(e); if (e.wind <= 0 && !e.charge) { e.rel = 1; if (!e.boss) sfx.swing(); } if (e.wind <= 0 && e.then) { const f = e.then; e.then = null; f(); } }
    else if (e.tired > 0) BOSSES.tire(e, dt); // a guardian getting its breath back: it neither walks nor turns
    else if (state === 'play' || state === 'dead' || live()) { const off = P === ME && state !== 'play'; // nobody here to fight: you are in a menu or down
      if (!off && !e.boss && !duel && (d < 12 && (e.aggro || !e.den || CAVES.clear(e, P)) || (e.called && e.k === "knight" && boss?.awake)) && Math.hypot(P.x - CAMP.x, P.z - CAMP.z) > 11) { if (!e.aggro) { e.alert = .45; e.cd = Math.max(e.cd, .5); cry(e, 'alert'); } e.aggro = 1; } if (!e.boss && ((d > 26 && !e.called) || Math.hypot(e.x - e.hx, e.z - e.hz) > 30 || off)) e.aggro = 0;
      const kobold = e.k === 'knight';
      const rush = kobold && d > 3.1 && d < 4.65;
      const reach = e.boss ? 6 : rush ? 4.1 : e.F.reach;
      if (e.boss || e.aggro) {
        const foe = focus(e), d = dist(e, foe), a = Math.atan2(foe.x - e.x, foe.z - e.z); e.face += angDiff(a, e.face) * Math.min(1, dt * 7);
        if ((state === 'play' || live() && foe !== ME) && e.cd <= 0 && (e.boss || d < reach + e.rad && (nextMobAttack.get(foe) || 0) <= mobCombatTime)) { e.pick = 1;
          if (e.boss) bossMove(e);
          else { e.yell = [[Math.max(.02, e.F.wind - .08), 'atk']]; e.wind = e.w0 = e.F.wind;
            if (kobold) {
              e.face = a;
              e.wind = e.w0 = rush ? .58 : e.slamNext ? .66 : .52;
              if (!rush) e.slamNext = !e.slamNext;
              e.yell[0][0] = e.wind - .08;
            }
            const attackDuration = e.wind + (e.k === 'lizard' ? LIZARD_FOLLOW_UP : 0);
            e.cd = attackDuration + MOB_EXTRA_RECOVERY + (e.F.rest ? rand(e.F.rest[0], e.F.rest[1]) : rand(2, 1.1));
            nextMobAttack.set(foe, mobCombatTime + attackDuration + MOB_ATTACK_GAP);
            if (kobold) {
              const h = {src:e, x:e.x, z:e.z, a, t:e.wind, dmg:e.dmg};
              if (rush) {
                hazard({...h,k:'lane',r:4.85,w:.74});
                e.charge = {a,d:.19,v:16};
              } else if (e.w0 === .66) {
                hazard({...h,k:'circle',x:e.x+Math.sin(a)*1.36,z:e.z+Math.cos(a)*1.36,r:1.55});
              } else hazard({...h,k:'cone',half:1.23,r:2.58});
            } else if (e.F.ranged) e.then = () => { const b = Math.atan2(foe.x - e.x, foe.z - e.z); hazard({ k: 'shot', x: e.x, z: e.z, y: e.y + 1.3, vx: Math.sin(b) * 9, vz: Math.cos(b) * 9, src: e, dmg: e.dmg, col: e.col }); };
            else if (e.k === 'boar') { hazard({ k: 'lane', x: e.x, z: e.z, a, w: .8, r: 9, t: e.wind, src: e, dmg: e.dmg }); e.charge = { a, d: .36, v: 22 }; }
            else if (e.k === 'wolf') { hazard({ k: 'cone', x: e.x, z: e.z, a, half: .5, r: 5, t: e.wind, src: e, dmg: e.dmg }); e.charge = { a, d: .24, v: 11.5 }; }
            else if (e.k === 'lizard') { const cut = t => hazard({ k: 'cone', x: e.x, z: e.z, a: e.face, half: .85, r: 3.6, t, src: e, dmg: e.dmg }); cut(e.wind); e.then = () => { e.wind = e.w0 = LIZARD_FOLLOW_UP; cut(e.wind); }; }
            else if (e.k === 'golem') hazard({ k: 'circle', x: e.x + Math.sin(a) * 1.6, z: e.z + Math.cos(a) * 1.6, r: 3, t: e.wind, src: e, dmg: e.dmg });
            else hazard({ k: 'cone', x: e.x, z: e.z, a, half: .85, r: reach + .9, t: e.wind, src: e, dmg: e.dmg }); }
        } else if (d > (e.boss ? 4.5 : e.F.ranged ? 8 : e.rad + 1.2)) mv = e.boss ? 3.4 + S.isle * .3 : e.F.spd; else if (e.F && e.F.ranged && d < 5) mv = -e.F.spd * .7;
      } else { const hd = Math.hypot(e.hx - e.x, e.hz - e.z); if (hd > 5) e.wa = Math.atan2(e.hx - e.x, e.hz - e.z); else if (e.cd < 0) { e.wa = rand(6.283); e.cd = rand(4, 1.5); } if (e.cd > 1 || hd > 5) { mv = hd > 12 ? e.F.spd * .8 : 1.2; e.face += angDiff(e.wa || 0, e.face) * dt * 4; } }
      e.x += Math.sin(e.face) * mv * dt; e.z += Math.cos(e.face) * mv * dt;
    }
    if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; const k = Math.exp(-9 * dt); e.kx *= k; e.kz *= k; }
    if (e.boss) keepRing(e, 14.5, true); else { collide(e, e.rad * .6); if (e.k === 'knight' && e.called) keepRing(e, 16.5, true);
      else if (e.den) keepRing(e, 25, false); else if (joined()) { const q = Math.hypot(e.x, e.z); if (q < 178) { e.x *= 178 / q; e.z *= 178 / q; } } for (const o of foes) if (o !== e && o.hp > 0 && !o.boss) { const m = o.rad + e.rad, reach = m + SPREAD.fight;
      if (Math.abs(o.x-e.x) > reach || Math.abs(o.z-e.z) > reach) continue;
      const q = dist(o, e); if (e.aggro && o.aggro && !e.charge && !(e.wind > 0) && q > .01 && q < m + SPREAD.fight) { const k = Math.min(1, dt * 5) * (m + SPREAD.fight - q) / q; e.x += (e.x - o.x) * k; e.z += (e.z - o.z) * k; } if (q < m && q > .01) { e.x += (e.x - o.x) / q * (m - q) * .4; e.z += (e.z - o.z) / q * (m - q) * .4; } } } preyNow = null; }
    if(e.den&&e.packId!==undefined){
      const south=run.packs[e.packId].z>run.pit.south;
      if(run.packs[e.packId].roomId===3){
        e.z=clamp(e.z,CAVES.CAVE_Z+run.pits[1].south+.85,CAVES.CAVE_Z+run.pit.north-.85);
        e.x=clamp(e.x,run.pit.x-3.8,run.pit.x+3.8);
      }else if(south)e.z=Math.max(e.z,CAVES.CAVE_Z+(gates[0].left?gates[0].z:run.pit.south)+1);
      else e.z=clamp(e.z,CAVES.CAVE_Z+gates[1].z+1,CAVES.CAVE_Z+run.pits[1].north-2);
    }
    e.y = height(e.x, e.z); e.g.position.set(e.x, e.y, e.z); e.g.rotation.y = e.face;
    e.rel = Math.max(0, (e.rel || 0) - dt * 2.9); e.fl = Math.max(0, (e.fl || 0) - dt * 5); e.alert = Math.max(0, (e.alert || 0) - dt); e.mvS = lerp(e.mvS || 0, mv ? 1 : 0, Math.min(1, dt * 10)); const ws = e.wind > 0 ? smooth(1 - e.wind / e.w0 + .15) : 0;
    // Keep simulation, collisions and combat at full speed. Sample distant
    // idle skeletons less frequently, using absolute animation time.
    if (!e.boss && !e.aggro && !e.hunter && !e.wind && !e.charge && !e.stag &&
        e.hp === e.max && !e.fl && !e.rel && !e.down && !e.flash && !e.lit && !e.alert &&
        (e.x-P.x)**2+(e.z-P.z)**2 > 42*42) {
      if (e.t < e.nextPose) continue;
      e.nextPose = e.t + .032;
    } else e.nextPose = 0;
    e.b.rotation.set(0, 0, 0); e.b.position.set(0, 0, 0); e.anim(e.t, ws, e.mvS, { rel: smooth(e.rel), ch: e.charge && e.wind <= 0 ? clamp(1 - e.charge.d / (e.charge.d0 || e.charge.d + .001), .02, 1) : 0 });
    { const f = e.fl * e.fl * (e.boss ? .25 : 1), al = Math.sin(e.alert / .45 * Math.PI), dz = e.stag > 0 ? 1 : 0; e.b.rotation.x += -Math.cos(e.fs || 0) * f * .26 - al * .2 + dz * (.22 + Math.sin(e.t * 5) * .06); e.b.rotation.z += Math.sin(e.fs || 0) * f * .26 + dz * Math.sin(e.t * 3.2) * .1; e.b.position.y += al * .22;
      if (e.hard && e.fl > 0) { const k = f * e.hard, s = e.side || 0, cs = Math.cos(e.fs || 0), sn = Math.sin(e.fs || 0); e.b.rotation.x += -cs * k * .34 + sn * s * k * .3; e.b.rotation.z += sn * k * .34 + cs * s * k * .36; e.b.rotation.y += s * k * .38; e.b.position.z -= cs * k * .22; e.b.position.y += k * .07; if (stop > 0 && !calm) { const j = .035 * e.hard; e.b.position.x += rand(j, -j); e.b.position.z += rand(j, -j); } } else e.hard = 0; } // your blow throws its body the way the blade went, and it shudders while the blade is stuck
    if (e.down > 0) { e.down -= dt; e.b.scale.y = e.down > 0 ? clamp(Math.max(.12, 1 - e.down * 2), .12, 1) : 1; }
    flashTick(e, dt);
    if (e.bar) { e.bar.b.visible = e.patrolGuard || e.hp < e.max || e === target; const f = clamp(e.hp / e.max, 0, 1); e.bar.c.scale.x = 1.24 * f + .001; e.bar.c.position.x = -.62 * (1 - f); e.bar.b.rotation.y = yaw - e.face; }
  }
  foes = foes.filter(e => e.hp > 0 || e.deadT > 0); if (boss && !foes.includes(boss)) boss = null;
  if (!duel && !indoors() && !(online() && !PALS.mine) && !(boss && boss.awake) && (respawn -= dt) < 0) { respawn = cave ? 5 : 1.6; if (!cave) { const e = foes.find(q => !q.den && !q.boss && !q.duel && q.hp > 0 && !q.aggro && q !== target && closest(q.x, q.z) > 135 && !GATEFOES.some(p => q.hx === p[0] && q.hz === p[1])); if (e) { foes = foes.filter(q => q !== e); drop(e.g); } } if (cave) { /* Finite encounters until the next expedition. */ } else if (foes.filter(e => !e.den).length < FIELD + (online() ? PALS.around() * 9 : 0)) spawnFoe(); }
};

/* ---------- Companions: found on the isles, won over in a duel, then fight beside you ---------- */
const PARTY_MAX = 4; // you plus three companions
const ROSTER = [
  { id: 'wren', name: 'Wren', isle: 0, weapon: 'spear', style: 'tail', lash: 1, coat: 0x4f7a4a, lining: 0xd9c48a, trim: 0xd9c48a, hair: 0x6b4128, skin: 0xd9a27a, legs: 0x5a4a3a, eye: 0x6a8a3a, glow: 0x9ad06a, tails: .34,
    hi: "Careful, you nearly stepped on my lunch. I'm Wren. I've been counting boars all morning, and it's dull work alone.", ask: 'I only travel with people who can keep up. Want to find out if you can?', win: "Ha! All right, you're quick. My spear is yours if you want it.", lose: 'You drop your shoulder before you swing. Fix that and come back.', full: "Your party is full already, so there's no spot for me to win. Come and find me if someone leaves." },
  { id: 'bram', name: 'Bram', isle: 0, weapon: 'hammer', style: 'short', beard: 1, wide: 1.16, pad: 2, coat: 0x7a4434, lining: 0x4a3028, trim: 0xb98a4a, hair: 0x8a4a2a, skin: 0xe0a888, legs: 0x4a4440, eye: 0x5a4a3a, glow: 0xffb35a, tails: .28,
    hi: 'Name is Bram. I used to mend gates. Now I mostly knock them down.', ask: 'If you want this hammer on your side, you had better be able to stand up to it.', win: 'Oof. Haven\'t been put on my back in years. Lead on, friend.', lose: 'Up you get. No shame in it, the hammer wins most arguments.', full: "You have a full party there. Four is the limit, so I won't fight you for a place that isn't open." },
  { id: 'sorrel', name: 'Sorrel', isle: 1, weapon: 'sword', style: 'short', pad: 1, coat: 0xb5622e, lining: 0x5a2c22, trim: 0xf0cf8a, hair: 0x2a2024, skin: 0x8a5a3c, legs: 0x3f3634, eye: 0xb07a2a, glow: 0xffa040, tails: .4,
    hi: 'You smell like wolf. That means you won, so well done. I\'m Sorrel.', ask: 'I have been looking for a proper duel since the kilns opened. Do you have a minute?', win: "That was the best fight I've had all year. I'm coming with you.", lose: 'So close! Rest a bit, then ask me again. Please do.', full: "Your party is full. A shame, I really wanted that duel. It will have to wait until you have room." },
  { id: 'odile', name: 'Odile', isle: 1, weapon: 'spear', style: 'bun', lash: 1, coat: 0x35607a, lining: 0xe8dcc0, trim: 0xe8dcc0, hair: 0x9a9088, skin: 0xe6b898, legs: 0x3a4250, eye: 0x4a6a8a, glow: 0x7ac8f0, tails: .52,
    hi: 'Sit, if you like. The view is free. I am Odile, and I taught spear for thirty years.', ask: 'One more lesson, perhaps? Beat me and I will gladly follow a better fighter.', win: 'Well struck. It seems I am the student again. Shall we?', lose: 'Patience. You attack when you are nervous. Breathe, then try once more.', full: 'Three companions already? Then your party is full, and a duel would settle nothing. Look after them.' },
  { id: 'ilka', name: 'Ilka', isle: 2, weapon: 'sword', style: 'bob', lash: 1, coat: 0xa9c2d2, lining: 0x5a7a9a, trim: 0x5a7a9a, hair: 0xe8e0d0, skin: 0xf0c8b0, legs: 0x4a5a70, eye: 0x4a90c0, glow: 0x8fe0ff, tails: .5, scarf: 0x5a7a9a,
    hi: 'Shh. Hear that? The ice sings when nobody is shouting. I am Ilka.', ask: 'I could use company, but only the steady kind. Will you cross blades with me?', win: 'You did not slip once. Good. I will walk with you.', lose: 'The ice got you as much as I did. Try again when your hands are warm.', full: 'Your party is full. No duel, then. I will stay here and listen to the ice.' },
  { id: 'fenn', name: 'Fenn', isle: 2, weapon: 'hammer', style: 'tousle', wide: 1.08, pad: 2, coat: 0x5a6a4a, lining: 0xe0d4bc, trim: 0xe0d4bc, hair: 0xc9a060, skin: 0xc98f6c, legs: 0x4a4038, eye: 0x5a7a4a, glow: 0xb0e080, tails: .3,
    hi: "You're real! I've been talking to a snowman for three days. I'm Fenn.", ask: 'Tell you what. Beat me and I come along, lose and you hear about the snowman. Deal?', win: 'Fair is fair. The snowman was a poor listener anyway.', lose: 'Right, so his name is Gerald, and he has opinions. Or we could go again?', full: 'Oh, your party is full. No room, no duel. Me and Gerald will manage.' },
  { id: 'maren', name: 'Maren', isle: 3, weapon: 'spear', style: 'bob', lash: 1, pad: 1, coat: 0x6a3f6e, lining: 0xf0a0a8, trim: 0xf0a0a8, hair: 0x4a2038, skin: 0xa8704e, legs: 0x35304a, eye: 0xc06a90, glow: 0xff8ab0, tails: .54,
    hi: "You made it to the last isle. Most people don't. I'm Maren, and I've been waiting for someone who would.", ask: 'I will not face that guardian beside a stranger. Show me how you fight.', win: 'Yes. That will do nicely. Let us finish this together.', lose: 'Not yet. But you are nearer than anyone else has been.', full: 'You already lead a full party. I cannot join or duel you now, but I am glad you are not alone.' },
  { id: 'cass', name: 'Cass', isle: 3, weapon: 'sword', style: 'short', wide: 1.05, coat: 0x3f8a86, lining: 0x24303f, trim: 0xe8e0c8, hair: 0x5a5560, skin: 0xd0a080, legs: 0x2f3644, eye: 0x3f8a86, glow: 0x7af0e0, tails: .46,
    hi: "Don't mind me. I'm just staring at the way out and feeling sorry for myself. Cass, by the way.", ask: 'A duel might shake it off. If you win, I am all yours. What do you say?', win: "There it is. I'd forgotten what that felt like. Right, where are we going?", lose: 'Huh. Still got it. Come back for a rematch, that helped.', full: "Looks like your party is full. Can't fight you for a spot that isn't there. Good luck in the arena." },
];
let party = [], npcs = [], duel = null, duelC = null, duelRing = null, pend = null, nearNpc = null, talking = null;
const standing = () => party.filter(c => !c.out); // companions who are not knocked out
const byId = id => ROSTER.find(r => r.id === id), talk = (t, s, aloud) => { const c = standing()[0]; say((c ? c.d.name + ': ' : '') + t, s, aloud && c ? c.d.id : '', t); }, names = () => party.map(c => c.d.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
const makeAlly = d => { const c = makeFolk(d); scene.add(c.g); return Object.assign(c, { entityType: d.weapon || d.kit?.sword ? 'NPC Player' : 'NPC', d, name: d.name, x: 0, z: 0, face: Math.PI, spd: 0, cd: rand(1.5), at: 0, dur: .5, key: 's1', roll: 0, rcd: 0, cheer: 0, sw: 0, fl: 0, seen: 0, hp: maxHp(), out: 0, ko: 0, inv: 0, calm: 9, rad: .35, tall: 2, bar: allyBar(c.g) }); };
const allyBar = g => { const b = bar(g, 2.35); b.c.material.color.set(0x5fd01e); return b; };
const standUp = (c, k = 1) => { if (FX) FX.revive(c); c.out = c.ko = 0; c.inv = 1.5; c.calm = 9; c.hp = Math.round(maxHp() * k); c.bar.b.visible = false; };
const hurtAlly = (c, d) => { // true when it landed
  if (state !== 'play' || duel || c.out || c.inv > 0 || c.roll > 0) return false;
  d = Math.max(1, Math.round(d * rand(1.1, .9))); c.hp -= d; c.inv = .5; c.calm = 0; c.fl = 1; number(c.x, height(c.x, c.z) + 2, c.z, d, 'bad');
  if (c.hp <= 0) { c.hp = 0; c.out = 14; c.ko = .001; c.at = c.roll = c.cheer = 0; c.hit = null; c.bar.b.visible = false; if (FX) FX.faint(c); say(boss?.awake && boss.hp>0 ? c.name+' is down until victory or respawn.' : c.name+' is down for 14 seconds.', 3); }
  return true;
};
const eachAlly = (h, hits) => {
  for (const c of hunters) {
    if (!c.g.visible || c.out || c.inv > 0 || h.met?.has(c) || !hits(c)) continue;
    (h.met = h.met || new Set()).add(c);
    c.hp -= h.dmg;
    c.inv = .6;
    c.fl = 1;
    if (c.hp <= 0) {
      if (c.prey) c.prey.hunter = null;
      c.prey = null;
      c.out = 1;
      c.hp = 0;
    }
  }
  for (const c of party) if (!(h.met && h.met.has(c)) && hits(c) && hurtAlly(c, h.dmg)) (h.met = h.met || new Set()).add(c); };
const place = (c, x, z, face = c.face) => { c.x = x; c.z = z; c.face = face; c.g.position.set(x, height(x, z), z); c.g.rotation.y = face; };
const mark = c => { c.mark = group(c.g, 0, 2.45, 0); }; // the diamond itself is drawn by markers.js
const wait = r => { const c = npcs.find(n => n.d.id === r.id) || makeAlly(r), p = S.spots[S.isle]; npcs.filter(n => n !== c).forEach(n => drop(n.g)); npcs = [c]; place(c, p[0], p[1], Math.atan2(CAMP.x - p[0], CAMP.z - p[1])); return c; }; // the floor's one companion takes their place
const settle = () => { // called whenever an isle loads: party follows you, and this floor's companion waits at their spot
  npcs.forEach(c => drop(c.g)); npcs = []; party = party.filter(c => !online() && S.party.includes(c.d.id) || (drop(c.g), false));
  if (!online()) S.party.forEach(id => { if (!party.some(c => c.d.id === id)) party.push(makeAlly(byId(id))); }); party.forEach((c, i) => { standUp(c); place(c, P.x + [1.8, -1.8, -3.1][i], P.z + [.8, 1, .1][i], Math.PI); c.pose(0, 0); });
  const r = byId(host(S.isle)); if (r) { const c = wait(r); mark(c); c.pose(0, 0); }
};
const swingAct = (key, p, combat) => { const m = MOVES[key], k = smooth((p - .22) / .4); return { arm: m.a.map((a, i) => lerp(a, m.b[i], k)), k, alt: key === 's2', dash: key === 'art1', combat }; };
const SWINGS = { sword: ['s1', 's2', 's3'], spear: ['art1', 'art0'], hammer: ['s3', 'art0'] };
const dust = (x, z, n = 2) => airy() ? AIR.puff(x, height(x, z), z, Math.min(12, Math.ceil(n * .7)), inTown() ? 0xcfc4b0 : ISLES[S.isle].path, n > 8 ? 1.5 : 1) : burst(x, height(x, z) + .08, z, n, ISLES[S.isle].path, 1.4, .07, .9);

const hunters = [];
let nextHunter = 0;
function clearHunters() {
  for (const c of hunters) {
    if (c.prey) c.prey.hunter = null;
    drop(c.g);
  }
  hunters.length = 0;
  nextHunter = 0;
}
function hunterGround(x, z) {
  return (!joined() || Math.hypot(x,z) > 177) && inland(x,z) > 3 &&
    WILDS.open(x,z,.36) && WILDS.slope(x,z) < .55;
}
function restSpot(c) {
  const options = [];
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4, r = 3 + i * .65;
    const x = c.x + r * Math.sin(a), z = c.z + r * Math.cos(a);
    const wet = WILDS.wetAt(x,z)[0];
    if (wet < -3 && !options.length) {
      for (const [tx,tz,radius,top] of WILDS.near(x,z)) {
        if (top !== 1e9 || radius > 2 || Math.hypot(tx-c.x,tz-c.z) > 22) continue;
        const face = Math.atan2(c.x-tx,c.z-tz);
        const px = tx + Math.sin(face)*(radius+.67), pz = tz + Math.cos(face)*(radius+.67);
        if (hunterGround(px,pz)) {
          options.push({x:px,z:pz,face,mode:'nap'});
          break;
        }
      }
    }
    if (wet < -.6 && wet > -3 && hunterGround(x,z)) {
      const face = Math.atan2(WILDS.wetAt(x+.5,z)[0]-WILDS.wetAt(x-.5,z)[0],
        WILDS.wetAt(x,z+.5)[0]-WILDS.wetAt(x,z-.5)[0]);
      options.push({x,z,face,mode:'bank'});
      break;
    }
  }
  return options.length && Math.random() < .8 ? pick(options) : {x:c.x,z:c.z,face:c.face,mode:Math.random()<.48?'grass':'sky'};
}
function wanderAfterFight(c) {
  if (c.prey) c.prey.hunter = null;
  c.prey = null;
  c.swing = 0;
  c.mode = 'roam';
  c.timer = rand(14, 8);
  c.turnIn = 0;
  c.walked = 0;
}
function roamHunter(c, dt) {
  c.turnIn -= dt;
  if (c.turnIn <= 0) {
    c.heading = c.face + rand(1.15, -1.15);
    c.turnIn = rand(4, 2);
  }
  c.face += angDiff(c.heading, c.face) * Math.min(1, dt * 5);
  const x = c.x + Math.sin(c.face) * 1.45 * dt;
  const z = c.z + Math.cos(c.face) * 1.45 * dt;
  if (!hunterGround(x,z)) {
    c.heading = c.face + 2.3;
    c.turnIn = 2;
    return 0;
  }
  const step = {x,z};
  collide(step,.28);
  const moved = dist(c,step);
  if (moved < dt * .25) c.turnIn = 0;
  c.walked += moved;
  c.x = step.x;
  c.z = step.z;
  return 1.45;
}
function hunterRest(c) {
  if (c.prey) c.prey.hunter = null;
  c.prey = null;
  c.swing = 0;
  c.goal = restSpot(c);
  c.timer = 13;
  c.mode = 'walk';
}
function hunterPose(mode) {
  return (set,t) => {
    const breath = Math.sin(t*1.55);
    if (mode === 'sky') {
      set('hd',-.42 + .06*breath,Math.sin(t*.54)*.42);
      set('sp',-.08 + breath*.04);
      set('aL',.06,0,.25+.12*breath);
      set('aR',.06,0,-.25-.12*breath);
      return;
    }
    if (mode === 'grass') {
      set('sp',.025*breath); set('hd',.08,.24,.1);
      set('aR',-2.14,0,-.24); set('eR',-1.24);
      set('aL',.04,0,.46); set('eL',-.06);
      set('lR',-.14,0,-.13); set('kR',.31);
      set('lL',-.03,0,.12); set('kL',.07);
      return;
    }
    const nap = mode === 'nap';
    set('sp',nap ? -.11 : .15 + breath*.03);
    set('hd',nap ? .47 : .26,nap ? .03 : Math.sin(t*.5)*.08,nap ? .07 : 0);
    for (const side of ['R','L']) {
      const sign = side === 'R' ? -1 : 1;
      set('l'+side,side === 'R' ? -2.06 : -1.65,0,sign*.16);
      set('k'+side,side === 'R' ? 1.14 : .32);
      set('a'+side,-.36,0,sign*.16);
      set('e'+side,-.96);
    }
  };
}
function tickHunters(dt) {
  if (online()) { if (hunters.length) clearHunters(); return; }
  const active = !cave && !indoors() && !duel && state === 'play' && !cine;
  if (!active) {
    for (const c of hunters) c.g.visible = !cave && !indoors() && !duel && dist(c,P)<110;
    return;
  }
  const available = e => e.hp > 0 && !e.den && !e.boss && !e.duel && !e.called && !e.hunter && (!e.aggro || dist(e,P)>14) && !e.playerHit;
  nextHunter -= dt;
  for (let i = hunters.length - 1; i >= 0; i--) {
    const c = hunters[i];
    if (c.hp > 0) continue;
    if (FX && !FX.die(c, dt)) continue;
    if (!FX) burst(c.x,height(c.x,c.z)+1,c.z,28,0xa6e6ff,6);
    drop(c.g);
    hunters.splice(i,1);
    nextHunter = rand(65,40);
  }
  if (nextHunter <= 0 && hunters.length < 3 && window.KIT && (!joined() || Math.hypot(P.x,P.z)>105)) {
    const prey = pick(foes.filter(e => available(e) && dist(e,P)<95 && dist(e,P)>13 && hunters.every(c=>dist(c,e)>16)));
    if (prey) {
      const a = rand(6.28), x = prey.x+Math.sin(a)*7, z = prey.z+Math.cos(a)*7;
      if (hunterGround(x,z)) {
        const kit = pick(['a1','m3','a3','a5'].map(id=>KIT.LOOKS[id]).filter(k=>!hunters.some(h=>h.d.id===k.look.id)));
        const c = makeAlly({...kit.look,cityFighter:true});
        Object.assign(c,{hunterNPC:true,cityWeapon:kit.look.weapon || kit.look.kit.sword,lvl:Math.max(1,MOBLVL[S.isle]+rand(4,-2)|0),fullArmor:!!(kit.look.kit.chest==='plate'&&kit.look.kit.arms&&kit.look.kit.legs),mode:'sky',timer:rand(6,1),swing:0});
        c.bar.b.removeFromParent();
        WATCH.arm(c);
        c.role = kit.role === 'Veteran' ? 'Veteran' : 'Adventurer';
        if (c.role === 'Veteran') {
          c.lvl += 5;
          c.folk = 0;
          c.bar.b.removeFromParent();
          WATCH.arm(c);
        }
        c.entityType = 'NPC Player';
        c.name = kit.name === 'Mercenary' ? '' : kit.name;
        c.tagN = c.role;
        c.tag = CITY.label(kit.name, `Lv. ${c.lvl}  ${c.role}`, c.lvl > 30 ? '#ffb45a' : '#d6f0c0');
        c.g.add(c.tag);
        place(c,x,z,a+Math.PI);
        hunters.push(c);
      }
    }
  }
  for (const c of hunters) {
    if (c.hp <= 0) continue;
    c.g.visible = dist(c,P)<110;
    if (!c.g.visible) {
      if (c.prey) wanderAfterFight(c);
      if (dist(c,P)>145) {
        const e = pick(foes.filter(f => available(f) && dist(f,P)>55 && dist(f,P)<95));
        if (e && hunterGround(e.x+6,e.z)) { place(c,e.x+6,e.z); c.mode='sky'; c.timer=2; }
      }
      continue;
    }
    c.timer -= dt;
    c.inv -= dt;
    c.fl = Math.max(0,c.fl-dt*4);
    if (c.prey && (c.prey.hp<=0 || !foes.includes(c.prey) || c.timer<=0 || dist(c,c.prey)>33)) wanderAfterFight(c);
    if (c.mode === 'roam' && c.fl <= .9) {
      if (c.timer > 0 || (c.walked < 5 && c.timer > -4)) {
        const pace = roamHunter(c,dt);
        place(c,c.x,c.z);
        c.pose(pace,dt,{look:Math.sin(time*.9)*.26});
        continue;
      }
      hunterRest(c);
    }
    if (!c.prey && (c.timer<=0 || c.fl>.9)) {
      const nearby = foes.filter(e=>available(e) && dist(c,e)<38);
      const prey = pick(nearby.filter(e=>dist(c,e)<14)) || pick(nearby);
      if (prey) {
        c.prey=prey;
        prey.hunter=c;
        c.mode='hunt';
        c.timer=30;
      } else hunterRest(c);
    }
    const goal = c.prey || (c.mode==='walk' && c.goal);
    let speed=0, act={};
    if (goal) {
      const d=dist(c,goal);
      c.face += angDiff(Math.atan2(goal.x-c.x,goal.z-c.z),c.face)*Math.min(1,dt*8);
      if (d>(c.prey ? 1.55+goal.rad : .45) && !c.swing) {
        speed=c.prey ? 4.6 : 1.55;
        const x=c.x+Math.sin(c.face)*speed*dt,z=c.z+Math.cos(c.face)*speed*dt;
        if (hunterGround(x,z)) {c.x=x;c.z=z;collide(c,.28);}
        else { if (c.prey) wanderAfterFight(c); else { c.mode='sky'; c.timer=3; } speed=0; }
      } else if (!c.prey) {
        c.mode=goal.mode;c.face=goal.face;c.timer=rand(18,7);
      } else {
        c.cd-=dt;
        if (c.cd<=0 && !c.swing) { c.swing=.58;c.cd=rand(2.2,1.2); }
        if (c.swing) {
          const before=c.swing;
          c.swing=Math.max(0,c.swing-dt);
          act=swingAct('s1',1-c.swing/.58,1);
          if (before>.36 && c.swing<=.36 && d<2.2+goal.rad) damage(goal,1,c,false);
        }
      }
    }
    if (c.prey) { act.combat=1;act.drawWeapon=true; }
    else if (c.mode!=='walk' && c.mode!=='roam') {
      act.do=hunterPose(c.mode);
      act.treeRest=c.mode==='nap';
      act.grassRest=c.mode==='grass';
      act.sleeping=act.treeRest || act.grassRest;
      c.hp=Math.min(c.max,c.hp+dt*6*SCALE[S.isle]);
    }
    act.flinch=c.fl;
    place(c,c.x,c.z);
    c.g.rotation.set(0,c.face,0);
    if (act.grassRest) {
      c.g.rotateX(-Math.PI/2);
      c.g.position.y += .14;
    }
    c.spd = speed;
    WATCH.show(c,dt,act);
    c.g.rotation.set(0,c.face,0);
    if(act.grassRest) {
      c.g.rotateX(-Math.PI/2);
      c.g.position.y += .14;
    }
  }
}
const tickAlly = (c, i, dt) => {
  const mx = maxHp(); c.inv -= dt; c.calm += dt; c.fl = Math.max(0, c.fl - dt * 4);
  if (c.out) { c.ko = Math.min(1, c.ko + dt * 1.9); c.pose(0, dt, { ko: c.ko }); if (state === 'play' && !(boss?.awake && boss.hp>0) && (c.out -= dt) <= 0) { standUp(c, .7); c.x = P.x - Math.sin(P.face + i) * 2; c.z = P.z - Math.cos(P.face + i) * 2; collide(c, .3); place(c, c.x, c.z, P.face); burst(c.x, height(c.x, c.z) + 1, c.z, 20, c.d.glow, 5); sfx.coin(); say(`${c.name} is back.`, 2); } return; }
  if (c.calm > 7) c.hp = Math.min(mx, c.hp + dt * mx * .035); { const f = clamp(c.hp / mx, 0, 1); c.bar.b.visible = f < .995 && !duel; c.bar.c.scale.x = 1.24 * f + .001; c.bar.c.position.x = -.62 * (1 - f); c.bar.b.rotation.y = yaw - c.face; }
  c.cd -= dt; c.at -= dt; c.roll -= dt; c.rcd -= dt; c.cheer -= dt;
  const jt = !duel && state === 'play' ? (target && target.hp > 0 && dist(target, P) < 16 ? target : nearest(9) || (boss && boss.awake && boss.hp > 0 && dist(boss, P) < 24 ? boss : null)) : null; let gx, gz, stopAt = .7, act = null;
  if (duel) { const a = i * 2.1 + 1; gx = duelC.x + Math.sin(a) * 12; gz = duelC.z + Math.cos(a) * 12; }
  else if (jt) { const a = Math.atan2(c.x - jt.x, c.z - jt.z) + [.3, -.35, .9][i] * dt * 6; gx = jt.x + Math.sin(a) * (jt.rad + (c.d.weapon === 'spear' ? 2 : 1.5)); gz = jt.z + Math.cos(a) * (jt.rad + (c.d.weapon === 'spear' ? 2 : 1.5)); stopAt = .45; }
  else { const o = [[1.7, -.8], [-1.7, -1], [3, -.1]][i], s = Math.sin(P.face), k = Math.cos(P.face); gx = P.x + k * o[0] + s * o[1]; gz = P.z - s * o[0] + k * o[1]; }
  const danger = hazards.find(h => h.t !== undefined && h.t < .5 && inHaz(h, c.x, c.z));
  if (danger && c.rcd <= 0) { c.roll = .42; c.rcd = 1.6; c.ra = Math.atan2(c.x - danger.x, c.z - danger.z) + rand(.5, -.5); c.at = 0; }
  const jd = Math.hypot(gx - c.x, gz - c.z), f0 = c.face;
  if (c.roll > 0) { const v = 11 * clamp(c.roll / .42 + .2, 0, 1); c.x += Math.sin(c.ra) * v * dt; c.z += Math.cos(c.ra) * v * dt; c.face += angDiff(c.ra, c.face) * Math.min(1, dt * 20); c.spd = 0; act = { roll: 1 - c.roll / .42 }; }
  else {
    const want = c.at > 0 ? 0 : jd > stopAt ? Math.min(P.sprint ? 12 : 8.6, 2 + jd * 1.7) : 0; c.spd = lerp(c.spd, want, Math.min(1, dt * 9));
    if (c.spd > .3) { const a = Math.atan2(gx - c.x, gz - c.z); c.x += Math.sin(a) * c.spd * dt; c.z += Math.cos(a) * c.spd * dt; if (!jt || jd > 2) c.face += angDiff(a, c.face) * Math.min(1, dt * 10); }
    const see = duel || jt; if (see && jd <= 2.4) c.face += angDiff(Math.atan2(see.x - c.x, see.z - c.z), c.face) * Math.min(1, dt * 11);
    if (jt && jd <= 1.6 && c.cd <= 0 && c.at <= 0) { const l = SWINGS[c.d.weapon]; c.key = l[(c.n = (c.n || 0) + 1) % l.length]; c.dur = c.at = c.d.weapon === 'hammer' ? .72 : .52; c.cd = rand(2, 1.4) + (c.d.weapon === 'hammer' ? .5 : 0); c.hit = jt; }
    if (c.hit && c.at < c.dur * .6) { const e = c.hit; c.hit = null; if (e.hp > 0 && dist(e, c) < e.rad + 3.4) damage(e, c.d.weapon === 'hammer' ? .55 : .38, c); }
    act = c.at > 0 ? swingAct(c.key, 1 - c.at / c.dur, 1) : { combat: jt ? 1 : 0, cheer: c.cheer > 0, look: jt ? angDiff(Math.atan2(jt.x - c.x, jt.z - c.z), c.face) : c.spd < .5 ? clamp(angDiff(Math.atan2(P.x - c.x, P.z - c.z), c.face), -.9, .9) * .6 : 0 };
  }
  for (const o of party) if (o !== c && !o.out) { const q = dist(o, c); if (q < .9 && q > .01) { c.x += (c.x - o.x) / q * (.9 - q) * .5; c.z += (c.z - o.z) / q * (.9 - q) * .5; } } { const q = dist(P, c); if (q < .8 && q > .01 && c.at <= 0) { c.x += (c.x - P.x) / q * (.8 - q); c.z += (c.z - P.z) / q * (.8 - q); } }
  if (Math.hypot(P.x - c.x, P.z - c.z) > 28) { c.x = P.x + rand(2, -2); c.z = P.z + rand(2, -2); } collide(c, .3);
  place(c, c.x, c.z); act.flinch = c.fl; act.turn = clamp(angDiff(c.face, f0) / (dt || 1), -6, 6); if (c.pose(c.spd, dt, act)) dust(c.x, c.z, 1);
};
const tickNpc = (c, dt) => { const d = dist(c, P); if (c.g.visible !== (!cave && d < 130)) c.g.visible = !cave && d < 130; if (!c.g.visible) return; const a = Math.atan2(P.x - c.x, P.z - c.z); if (d < 9 && !c.seen) c.seen = 2.4; if (c.seen > .01) c.seen = Math.max(.01, c.seen - dt); if (d < 6 && !c.kneel) c.face += angDiff(a, c.face) * Math.min(1, dt * 4); c.mark.visible = !c.kneel; c.mark.position.y = 2.45 + Math.sin(time * 2.4) * .08; c.mark.rotation.y = time * 1.6; place(c, c.x, c.z); c.pose(0, dt, c.kneel ? { land: 1 } : { wave: c.seen > .2 && d > 2.5, look: d < 12 ? angDiff(a, c.face) : 0 }); };

/* The duel itself. The companion becomes an enemy that dodges, guards and telegraphs like everyone else. */
const DUEL = {
  sword: [{ key: 's1', w: .5, reach: 2.6, go: (e, a, H) => { H({ k: 'cone', half: .95, r: 3.3, t: e.wind }); e.then = () => { e.wind = e.w0 = .42; e.key = 's2'; H({ k: 'cone', x: e.x, z: e.z, a: e.face, half: .95, r: 3.3, t: .42 }); }; } }, { key: 'art1', w: .62, reach: 7, go: (e, a, H) => { H({ k: 'lane', w: .75, r: 8, t: e.wind }); e.charge = { a, d: .28, v: 25 }; } }],
  spear: [{ key: 'art1', w: .55, reach: 4.4, go: (e, a, H) => { H({ k: 'lane', w: .6, r: 6, t: e.wind }); e.charge = { a, d: .1, v: 18 }; } }, { key: 'art0', w: .72, reach: 3.4, go: (e, a, H) => H({ k: 'cone', half: 1.5, r: 4.4, t: e.wind }) }],
  hammer: [{ key: 's3', w: .85, reach: 3, go: (e, a, H) => H({ k: 'circle', x: e.x + Math.sin(a) * 1.9, z: e.z + Math.cos(a) * 1.9, r: 3.1, t: e.wind, big: 1, dmg: e.dmg * 1.25 }) }, { key: 'art0', w: .8, reach: 3, go: (e, a, H) => H({ k: 'circle', r: 4, t: e.wind }) }],
};
const startDuel = c => { riseUp(); if (strolling()) setFP(true);
  clearHaz(); npcs = npcs.filter(n => n !== c); c.mark.visible = false; if (FX) FX.revive(c); const i = S.isle, hp = Math.round(400 * SCALE[i]);
  Object.assign(c, { duel: true, k: 'duel', F: { shield: false }, hp, max: hp, dmg: 12 * HURT[i], rad: .45, tall: 2, poise: 0, poiseM: 150, stag: 0, wind: 0, w0: 1, charge: 0, then: null, cd: 1.7, kx: 0, kz: 0, col: c.d.glow, t: 0, flash: 0, n: 0, block: 0, hop: 0, sw: 0, act: null, side: 1, y: 0, mt: -1 });
  foes.forEach(e => { e.wind = e.charge = e.aggro = 0; e.then = e.yell = null; }); foes.push(c); duel = c; duelC = { x: c.x, z: c.z };
  duelRing = new T.Mesh(G('dring', () => new T.CylinderGeometry(1, 1, 1, 64, 1, true)), new T.MeshBasicMaterial({ color: c.d.glow, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false })); duelRing.scale.set(10.4, 1.6, 10.4); duelRing.position.set(c.x, height(c.x, c.z) + .5, c.z); scene.add(duelRing);
  const a = Math.atan2(P.x - c.x, P.z - c.z); P.x = c.x + Math.sin(a) * 4.5; P.z = c.z + Math.cos(a) * 4.5; Object.assign(P, { face: a + Math.PI, hp: maxHp(), en: maxEn(), mv: null, inv: .8, spd: 0 }); yaw = a; c.face = a; target = c; locked = false; sayT = 0; $('say').style.opacity = 0; banner('Duel', c.name + ' draws first', 1.8); sfx.parry(); resume(); play('duel', c, 2.7, () => { c.cd = .9; sfx.parry(); });
};
const endDuel = win => {
  const c = duel; if (!c) return; clearHaz(); foes = foes.filter(e => e !== c); duel = null; drop(duelRing); target = null; locked = false; c.flash = 0; flashTick(c, 0); if (FX) FX.heal(c); c.duel = false; c.hop = 0; c.kneel = win; npcs.push(c); state = 'cut'; P.mv = null; P.guard = 0; P.hop = 0; P.dodge = 0; P.spd = 0;
  if (win) { if (!S.beat.includes(c.d.id)) S.beat.push(c.d.id); P.cheer = 1.5; party.forEach(q => { q.cheer = 1.6; }); sfx.level(); burst(c.x, height(c.x, c.z) + 1, c.z, 30, c.d.glow, 6, .13, 4); banner('Duel won', c.name + ' yields', 1.8); store(); } else { P.ko = .001; c.cheer = 0; banner('Duel lost', 'No harm done', 1.8); sfx.no(); }
  pend = { t: 1.7, f: () => { P.hp = Math.max(P.hp, maxHp() * .6); P.ko = 0; c.kneel = false; if (cine) endCine(); dialog(c, win ? 'win' : 'lose'); } };
  if (win) { play('won', c, 9); state = 'cut'; }
};
const dialog = (c, k, mid) => { // one small conversation per companion; the choices depend on your party and past duels
  state = 'pause'; unlock(); guardOn(false); talking = c; c.mark.visible = false; talkShot(c); nearNpc = c; const full = S.party.length >= PARTY_MAX - 1, beat = S.beat.includes(c.d.id), b = (a, t, go) => `<button ${go ? 'class="go" ' : ''}data-a="${a}">${t}</button>`;
  const said = full ? [k === 'win' ? c.d.win : '', c.d.full] : beat ? [k === 'win' ? c.d.win : 'You already beat me fair and square. The offer still stands, if you want me along.'] : k === 'lose' ? [c.d.lose] : [c.d.hi, c.d.ask]; const soul = window.SOULS;
  if (soul && !k && mid === undefined) { said[0] = soul.open(c.d.id, said[0]); if (soul.mood === 'cold') said.length = 1; } // what they notice first
  const talkRow = soul ? soul.choices(c.d.id) : '', body = mid !== undefined ? mid : said.filter(Boolean).map(t => soul ? soul.html(t) : `<p>${t}</p>`).join(''); if (mid === undefined) tell(c.d.id, soul ? soul.spoken(said.join(' ')) : said.join(' '));
  if (online()) return showPanel(c.name, body + talkRow + `<p>Duels and invitations wait until you play on your own again.</p><div class="row">${b('resume', 'Goodbye', 1)}</div>`);
  if (full) return showPanel(c.name, body + talkRow + `<div class="row">${b('resume', 'Goodbye', 1)}</div>`);
  if (beat) return showPanel(c.name, body + talkRow + `<div class="row">${b('join', `Invite ${c.name}`, 1)}${b('resume', 'Not now')}</div>`);
  showPanel(c.name, body + talkRow + `<div class="row">${k === 'lose' ? b('duel', 'Try again', 1) : b('duel', `Duel ${c.name}`, 1)}${b('resume', 'Not now')}</div>`);
};
const join = c => { if (S.party.length >= PARTY_MAX - 1 || S.party.includes(c.d.id)) return; S.party.push(c.d.id); npcs = npcs.filter(n => n !== c); drop(c.mark); standUp(c); c.rad = .35; c.cheer = 1.2; party.push(c); store(); sfx.level(); banner(c.name + ' joined', `Party ${party.length + 1} of ${PARTY_MAX}`, 2.4); };
const leave = id => { const c = party.find(q => q.d.id === id); S.party = S.party.filter(q => q !== id); party = party.filter(q => q !== c); if (c) { S.pals[c.d.isle] = id; standUp(c); if (c.d.isle === S.isle && !cave) { npcs.forEach(n => drop(n.g)); npcs = [c]; wait(c.d); mark(c); c.seen = 0; } else drop(c.g); } store(); }; // whoever goes home is that floor's companion again
const tickDuelist = (e, dt) => {
  e.t += dt; e.cd -= dt; e.roll -= dt; e.sw -= dt; e.block -= dt; e.rcd -= dt; e.fl = Math.max(0, e.fl - dt * 4); const d = dist(e, P), a = Math.atan2(P.x - e.x, P.z - e.z), half = e.hp < e.max * .5, f0 = e.face; let act = { combat: 1, look: 0 }, sp = 0; e.F.shield = e.block > 0;
  if (state !== 'play') act = { combat: 1 };
  else if (e.stag > 0) { e.stag -= dt; e.block = 0; act = { flinch: 1.3, land: e.stag > .5 }; }
  else if (e.roll > 0) { const v = 12 * clamp(e.roll / .4 + .2, 0, 1); e.x += Math.sin(e.ra) * v * dt; e.z += Math.cos(e.ra) * v * dt; e.face = e.ra; act = { roll: 1 - e.roll / .4 }; }
  else if (e.wind > 0) {
    e.wind -= dt; const p = clamp(1 - e.wind / e.w0, 0, 1); act = swingAct(e.key, .2 * p, 1); if (e.leap) { e.x += (e.leap.x - e.x) * Math.min(1, dt * 5); e.z += (e.leap.z - e.z) * Math.min(1, dt * 5); e.hop = Math.sin(p * Math.PI) * 3.2; act.air = Math.min(1, e.hop); }
    if (e.wind <= 0) { e.sw = .42; e.hop = 0; if (e.leap) { e.leap = null; dust(e.x, e.z, 14); waveRing(e.x, e.z, 3.8, e.d.glow); } sfx.swing(); if (e.then) { const f = e.then; e.then = null; f(); } }
  } else {
    if (e.charge) { e.charge.d -= dt; e.x += Math.sin(e.charge.a) * e.charge.v * dt; e.z += Math.cos(e.charge.a) * e.charge.v * dt; if (e.charge.d <= 0) e.charge = 0; }
    if (e.sw > 0) act = swingAct(e.key, 1 - e.sw / .42 * .75, 1);
    else {
      e.face += angDiff(a, e.face) * Math.min(1, dt * 9); if (P.mv && P.mv !== e.saw && d < 4.5 && e.rcd <= 0) { e.saw = P.mv; const r = Math.random(); if (r < .22) { e.roll = .4; e.rcd = 1.5; e.ra = a + Math.PI + rand(1, -1); } else if (r < .5) { e.block = .7; e.rcd = 1.3; } } else if (!P.mv) e.saw = null;
      if (e.block > 0) act = { guard: 1 };
      else {
        const l = DUEL[e.d.weapon], m = half && e.n % 4 === 3 ? { key: 'art3', w: 1, reach: 9, go: (q, b, H) => { q.leap = { x: P.x, z: P.z }; H({ k: 'circle', x: P.x, z: P.z, r: 3.4, t: q.wind, big: 1, dmg: q.dmg * 1.3 }); } } : l[e.n % 2];
        if (e.cd <= 0 && d < m.reach) { e.n++; e.key = m.key; e.wind = e.w0 = m.w * (half ? .85 : 1); e.face = a; e.cd = e.wind + rand(1.5, .8) * (half ? .75 : 1); m.go(e, a, o => hazard(Object.assign({ x: e.x, z: e.z, a, src: e, dmg: e.dmg }, o))); }
        else { if (Math.random() < dt * .5) e.side *= -1; const far = d > (e.cd > .3 ? 3.4 : 2.2), ma = far ? a : a + e.side * 1.57; sp = far ? 5.6 : 1.9; e.x += Math.sin(ma) * sp * dt; e.z += Math.cos(ma) * sp * dt; act.flinch = e.fl; }
      }
    }
  }
  if (e.kx || e.kz) { e.x += e.kx * dt * .6; e.z += e.kz * dt * .6; const k = Math.exp(-9 * dt); e.kx *= k; e.kz *= k; }
  collide(e, .3); const cx = e.x - duelC.x, cz = e.z - duelC.z, cd = Math.hypot(cx, cz); if (cd > 9.6) { e.x = duelC.x + cx / cd * 9.6; e.z = duelC.z + cz / cd * 9.6; }
  e.spd = lerp(e.spd, sp, Math.min(1, dt * 10)); e.y = height(e.x, e.z); e.g.position.set(e.x, e.y + e.hop, e.z); e.g.rotation.y = e.face; act.turn = clamp(angDiff(e.face, f0) / (dt || 1), -6, 6); if (e.pose(e.spd, dt, act)) dust(e.x, e.z, 1); flashTick(e, dt);
};

/* ---------- Simulation ---------- */
const tick = dt => {
  P.startX=P.x;P.startZ=P.z;
  restedHUD();
  if (state === 'play' && !indoors() && !going) MAPS.explore(dt);
  if (cine && (cine.t += dt * (cine.k === 'fall' ? 2.2 : 1)) >= cine.dur) endCine();
  time += dt; windU.value = time; const mh = maxHp();
  if (state === 'play' && !cine) { SUPPLIES.tick(dt); potTip(); }
  P.inv -= dt; P.combo -= dt; P.seen += dt; P.cds = P.cds.map(c => Math.max(0, c - dt)); if (P.en < P.en0 - .01) P.rest = Math.max(P.rest || 0, STAM.wait); else P.rest -= dt; if (P.en < STAM.cost.s1) { if (!P.dry) spent(); } else if (P.dry && !(P.rest > 0)) P.dry = 0; if (!P.guard && !(P.rest > 0)) P.en = Math.min(maxEn(), P.en + dt * enRate()); P.en0 = P.en; if (P.seen > 7 && !fightOn()) P.hp = Math.min(mh, P.hp + dt * mh * .035);
  const d = moveDir(); let act = null, vis = 0;
  if (state !== 'play' || cine) P.hold = null;
  if (state === 'play') {
    if (window.BLOCK) BLOCK.tick(dt, P.guard); if (P.want && !P.guard) raise(false); charge(dt); if (P.hopAsk > time && (!P.mv || loose())) jump(); if (P.queue && !P.mv && P.dodge <= 0 && !(HIT.out > 0) && time >= (P.busy || 0)) { P.queue = 0; slash(); }
    if (HIT.tick(dt)) { if (fp()) P.face = ahead(); }
    else if (P.sit && (d || Math.hypot(P.x - P.sit.x, P.z - P.sit.z) > 2.6)) { riseUp(); P.spd = 0; }
    else if (P.sit) { const s = P.sit, k = Math.min(1, dt * 9), t0 = s.t; s.t += dt; P.spd = 0; P.x += (s.x - P.x) * k; P.z += (s.z - P.z) * k; P.face += angDiff(s.face, P.face) * k; if (fp() && s.bench && t0 < .6) yaw += angDiff(s.face + Math.PI, yaw) * k; act = { sit: s.bench ? 'bench' : 'floor' }; }
    else if (P.dodge > 0) { P.dodge -= dt; const v = (5.6 + 4.4 * clamp(P.dodge / .5, 0, 1)) * WILDS.waterDrag(); P.x += Math.sin(P.da) * v * dt; P.z += Math.cos(P.da) * v * dt; P.spd = P.dodge <= 0 && d && !P.back ? 5.6 : 0; }
    else if (P.mv) {
      const m = P.mv, t0 = P.mt, fast = dt * HIT.rate() * (P.bite > 0 ? .3 : 1); P.bite = Math.max(0, (P.bite || 0) - dt); P.mt += fast; // the blade catches in what it hit, then tears free
      const t = P.mt, first = m.hits.length ? m.hits[m.hits.length - 1][0] : m.dur * .6;
      const vv = m.dash || m.leap ? (t < first ? P.lv : 0) : P.jump ? 0 : P.lv * Math.max(0, 1 - t / .22); P.x += Math.sin(P.face) * vv * fast * WILDS.waterDrag(); P.z += Math.cos(P.face) * vv * fast * WILDS.waterDrag();
      for (const h of m.hits) if (t0 < h[0] && t >= h[0]) { let met = 0; for (const e of inReach()) if (dist(e, P) - (e.rad || .4) < h[1] && (dist(e, P) < (e.rad || .4) + .8 || Math.abs(angDiff(Math.atan2(e.x - P.x, e.z - P.z), P.face)) < h[2] / 2)) { met = 1; damage(e, h[3], P, m.heavy); } landed(h, m.hits.indexOf(h), met); if (m.wave) { waveRing(P.x, P.z, h[1], EDGE ? EDGE.look(P.key).hue : 0xffe08a); shake = Math.max(shake, .2); } if (m.hits.length > 1) sfx.swing(); }
      if (m.dash) for (const e of inReach()) if (!P.tagged.has(e) && dist(e, P) - (e.rad || .4) < 1.5) { P.tagged.add(e); damage(e, m.dash, P, 1); }
      const k = smooth(m.spin ? t / m.dur : (t - first * .45) / (m.dur * .42)); act = { arm: m.a.map((a, i) => lerp(a, m.b[i], k)), k, alt: P.key === 's2', dash: !!m.dash, key: P.key, t: P.mt, spin: m.spin || 0 };
      P.hop = m.leap ? Math.sin(clamp(t / first, 0, 1) * Math.PI) * m.leap : 0; if (m.spin) vis = k * Math.PI * 2 * m.spin;
      if (m.next && P.queue && t > m.dur * .72) startMove(m.next); else if (t >= m.dur) { P.nextK = m.next; P.combo = .5; P.mv = null; P.hop = 0; if (P.queue) startMove('s1'); }
      if (!P.jump) P.spd = 0; else { const top = (keys.ShiftLeft || P.padRun) && !P.gassed ? 7.2 * SPRINT.mult : 7.2; P.spd = lerp(P.spd, d ? top * d.l * WILDS.waterDrag((keys.ShiftLeft || P.padRun) && !P.gassed) : 0, Math.min(1, dt * 12)); if (d) { P.x += Math.sin(d.a) * P.spd * dt; P.z += Math.cos(d.a) * P.spd * dt; } }
    } else {
      const asked = keys.ShiftLeft || P.padRun, slow = P.guard || (P.hold && P.hold.c >= 0 && !P.jump); if (!asked) P.gassed = 0; // run dry and you have to press sprint again
      P.sprint = !!(asked && d && d.l > .5 && !slow && !indoors() && !P.gassed && P.en > 0); if (P.sprint) { P.en = Math.max(0, P.en - SPRINT.drain * dt); if (P.en <= 0) { P.gassed = 1; winded(); } }
      const run = (slow ? 3.4 : P.sprint ? 7.2 * SPRINT.mult : 7.2) * WILDS.drag(P.sprint), want = d ? run * d.l : 0; P.spd = lerp(P.spd, want, Math.min(1, dt * 12));
      if (fp()) P.face = ahead(); else if (d) P.face += angDiff(d.a, P.face) * Math.min(1, dt * 13); else if (P.guard && target) P.face += angDiff(Math.atan2(target.x - P.x, target.z - P.z), P.face) * Math.min(1, dt * 12);
      if (d) P.ma = d.a; const a = d ? d.a : fp() && P.ma !== undefined ? P.ma : P.face; P.x += Math.sin(a) * P.spd * dt; P.z += Math.cos(a) * P.spd * dt; act = P.guard ? { guard: 1 } : null;
    }
    if (!P.sit) collide(P, .35); if (duel) { const x = P.x - duelC.x, z = P.z - duelC.z, q = Math.hypot(x, z); if (q > 9.9) { P.x = duelC.x + x / q * 9.9; P.z = duelC.z + z / q * 9.9; } } else if (fightOn()) keepRing(P, 17.6, true); else if (cave && sealed() && keepRing(P, ARENA_R + 1.8, false) && sayT <= 0) say(`The boss chamber opens at level ${ISLES[S.isle].boss.entry}. You are level ${S.lvl}.`, 2.5);
    if (!WILDS.aloft()) for (const e of alive()) { const q = dist(e, P), m = e.rad + (fp() ? P.mv ? 1.2 : .8 : .35); if (q < m && q > .01 && P.dodge <= 0 && (!P.mv || fp())) { const k = fp() && !(P.mv && P.mv.dash) ? Math.max(e.rad + .35, Math.min(m, q + dt * 9)) : m; P.x = e.x + (P.x - e.x) / q * k; P.z = e.z + (P.z - e.z) / q * k; } }
  }
  if (cave && boss && boss.hp > 0 && state === 'play' && !going && !cine && !sealed() &&
      Math.hypot(P.x - ARENA.x, P.z - ARENA.z) <= ARENA_R && inLair(P) && teach('boss', false, boss)) return;
  if(cave&&state==='play')checkGates(dt);
  if(state!=='dead')WILDS.foot(dt);
  if(cave && state==='play' && P.inv<=0 && P.y>=0 && P.y<1.38){
    for(const trap of run.spikes){
      const z=CAVES.CAVE_Z+trap.z;
      if(Math.hypot(P.x-trap.x,P.z-z)>(P.y>1.13?.34:.78))continue;
      if(hurt(maxHp()*.22,null,{k:'spikes',x:trap.x,z}))P.inv=1.1;
      break;
    }
  }
  hero.g.position.set(P.x, P.y + P.hop, P.z); hero.g.rotation.y = P.face + (fp() ? 0 : vis);
  if(cave && state==='play' && P.y<=-PIT_FATAL_DEPTH && P.hp>0){
    P.hp=0;
    die();
    return;
  }
  P.fl = Math.max(0, (P.fl || 0) - dt * 3.6); P.cheer = Math.max(0, (P.cheer || 0) - dt); P.land = Math.max(0, (P.land || 0) - dt); if (P.ko) P.ko = Math.min(1, P.ko + dt * 1.9); if (P.wasHop > .4 && P.hop <= .05) { P.land = .22; dust(P.x, P.z, 16); } P.wasHop = P.hop;
  act = Object.assign(act || {}, { roll: P.dodge > 0 ? 1.001 - P.dodge / .5 : 0, parry: P.par = Math.max(0, (P.par || 0) - dt), back: P.back, ko: P.ko, air: P.jump ? 1 : P.hop > .05 ? Math.min(1, P.hop) : 0, land: P.land > 0, flinch: P.fl, hit: HIT.act(), cheer: P.cheer > 0 && !P.mv && P.spd < .5, turn: clamp(angDiff(P.face, P.pf === undefined ? P.face : P.pf) / (dt || 1), -6, 6) }); P.pf = P.face;
  { const lk = target && dist(target, P) < 13 ? target : nearNpc && near === 'npc' ? nearNpc : null; if (lk) act.look = angDiff(Math.atan2(lk.x - P.x, lk.z - P.z), P.face); act.combat = target && target.hp > 0 && dist(target, P) < 11 ? 1 : 0; }
  chargeBar();
  if (!MENU.isOpen && !talking && hero.pose(P.spd, dt, act)) { dust(P.x, P.z, 3); sfx.step(); }

  if (pend && (pend.t -= dt) <= 0) { const f = pend.f; pend = null; f(); }
  if (indoors()) { party.forEach((c, i) => INDOORS.pal(c, i, dt)); INDOORS.tick(dt, P); } else party.forEach((c, i) => tickAlly(c, i, dt)); npcs.forEach(c => { if (c !== talking) tickNpc(c, dt); }); if (window.SOULS) SOULS.tick(dt); if (outside()) { CITY.tick(dt, P); WILDS.breathe(CITY.night); } WILDS.tick(dt); if (CITY) WATCH.tick(dt); if (cave) CAVES.tick(dt, P); else if (world.userData.tam && dist(P, CAMP) < 90) world.userData.tam.pose(0, dt, { wave: Math.hypot(P.x - CAMP.x - 5, P.z - CAMP.z + 3) < 7 && time % 9 < 1.6 }); tickMotes(dt);
  healT -= dt; if (standing().length && !duel && state === 'play' && P.hp < mh * .35 && healT <= 0) { healT = 28; const h = Math.round(mh * .3); P.hp += h; number(P.x, P.y + 2, P.z, '+' + h, 'good'); burst(P.x, P.y + 1, P.z, 16, 0x9fffc0, 3); talk('Hold still, patching you up!', 2.5, true); }

  if (target && (target.hp <= 0 || target.folk && !target.foe || dist(target, P) > 30)) { target = null; locked = false; } if (!locked) target = nearest(12);
  if (PALS) PALS.tick(dt); dungeonTick(); tickHunters(dt); tickFoes(dt); tickHaz(dt); if (FX) FX.tick(dt); if (BOAR) BOAR.tick(dt);
  // interactions
  near = null; if (inTown()) { if (state === 'play' && !WATCH.hot) { townNpc = CITY.reach(P); near = townNpc ? 'town' : (townNpc = CITY.passer(P)) ? 'passer' : null; if (window.INDOORS) { const q = indoors() ? INDOORS.near(P) : null, d = !indoors() && INDOORS.doorNear(P); if (indoors()) { near = q ? q[0] : null; townNpc = q && q[1] || null; } else if (d) { near = 'door'; townDoor = d; } } } }
  else if (state === 'play' && !duel && !fightOn()) { nearNpc = npcs.find(c => dist(c, P) < 2.8) || null; if (nearNpc) near = 'npc'; if (world.userData.tam && Math.hypot(P.x - CAMP.x - 5, P.z - CAMP.z + 3) < 4.5) near = 'shop'; else if (portal.visible && Math.hypot(P.x - ARENA.x, P.z - ARENA.z) < 3.5) near = 'portal'; if (CHESTS && CHESTS.near()) near = 'chest'; if (WILDS.at2) near = 'hop'; if(cacheInReach())near='cache'; }
  if (CHESTS) CHESTS.tick(dt);
  if (state === 'play' && !near && !P.sit && inTown() && (indoors() ? INDOORS : CITY).seat(P)) near = 'bench';
  stone = stones.reduce((a, b) => dist(b, P) < dist(a, P) ? b : a); if (!cave) { stone.tick(dt); if (state === 'play' && !duel && !WATCH.hot && !(boss && boss.awake) && Math.hypot(P.x - stone.x, P.z - stone.z) < 3.4) near = 'stone'; if (P.sit) near = 'up'; if (wayT > 0 && (wayT -= dt) <= 0 && near === 'stone') wayMenu(); }
  if (!sealed() && !fightOn()) gate.visible = false; else { gate.visible = true; gate.material.opacity = .16 + Math.sin(time * 2) * .05; }
  portal.children[0].rotation.y = time; passages(dt); fieldDiscovery(); if (cave) return music(dt);
  if (world.userData.fire) world.userData.fire.children.forEach((f, i) => { if (f.isLight) f.intensity = 1.1 + Math.sin(time * 11) * .15 + Math.sin(time * 23) * .1; else { f.scale.y = [.95, .75, .7, .55][i] * (1 + Math.sin(time * (9 + i * 3) + i * 2) * .16); f.rotation.set(Math.sin(time * 5 + i) * .08, time * (1 + i * .4), Math.sin(time * 6 + i * 2) * .1); } }); if (Math.random() < dt * 3 && dist(P, CAMP) < 20) burst(CAMP.x - 2, height(CAMP.x, CAMP.z) + 1, CAMP.z - 1, 1, 0xffb04a, .8, .05, 3.5);
  music(dt);
};

/* ---------- Cinematic look: bloom, light shafts, colour grade, vignette ---------- */
const GRADE = [ // shadow tint, highlight tint, saturation, exposure
  [0x1a3354, 0xfff3e2, 1.12, .98], [0x3a1c3a, 0xffeed8, 1.12, .96], [0x1c2c56, 0xfdf4f2, 1.08, .88], [0x24164a, 0xffe8ea, 1.16, 1.06],
];
let post = null; const FSV = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const makePost = () => {
  const pass = (fs, un) => new T.ShaderMaterial({ vertexShader: FSV, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false }), rt = s => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: s || 0, depthBuffer: !!s, stencilBuffer: !!s, /* gives a 24-bit depth buffer, so far walls don't flicker */ minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  const q = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; sc.add(q);
  const p = { main: rt(4), a: [rt(), rt()], b: [rt(), rt()], ray: rt(), q, sc, c };
  p.bright = pass('varying vec2 u; uniform sampler2D t; void main(){ vec3 c = texture2D(t, u).rgb; c = c.r + c.g + c.b >= 0. ? min(c, vec3(4.)) : vec3(0.); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.82, 1.5, l), 1.); }', { t: { value: null } });
  p.blur = pass('varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, u).rgb * .227; c += (texture2D(t, u + d * 1.385).rgb + texture2D(t, u - d * 1.385).rgb) * .316; c += (texture2D(t, u + d * 3.23).rgb + texture2D(t, u - d * 3.23).rgb) * .07; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new T.Vector2() } });
  p.shaft = pass('varying vec2 u; uniform sampler2D t; uniform vec2 s; void main(){ vec2 d = (s - u) / 26. * .85, q = u; float w = 1., a = 0.; vec3 c = vec3(0.); for (int i = 0; i < 26; i++) { q += d; vec3 k = texture2D(t, q).rgb; if (!(k.r + k.g + k.b >= 0.)) k = vec3(0.); c += k * smoothstep(.62, 1.15, dot(k, vec3(.3, .5, .2))) * w; a += w; w *= .95; } gl_FragColor = vec4(c / a, 1.); }', { t: { value: null }, s: { value: new T.Vector2() } });
  p.final = pass(`varying vec2 u; uniform sampler2D t, b1, b2, ry; uniform vec3 lo, hi; uniform vec4 k; uniform vec3 ln; uniform float asp, foc, hz; vec3 px(vec2 p){ vec3 v = texture2D(t, p).rgb; if (v.r + v.g + v.b >= 0.) return v; v = texture2D(t, p + vec2(.003, 0.)).rgb; if (v.r + v.g + v.b >= 0.) return v; v = texture2D(t, p - vec2(.003, 0.)).rgb; return v.r + v.g + v.b >= 0. ? v : vec3(.1); } // a pixel that failed to light borrows from its neighbour
    // ln: the headset lens in first person. x stretches the sides, y bends lines near the edge, z is the dark surround
    vec2 lens(vec2 p){ vec2 q = p - .5, k = 4. * q * q; return .5 + q * (1. + ln.x * vec2(1., .45) * (1. - k) - ln.y * (1. - k) * k.yx); }
    void main(){ vec2 w = lens(u), q = u - .5; float r = dot(q * vec2(asp / 1.5, 1.), q * vec2(asp / 1.5, 1.)); vec3 c = px(w); if (hz > .002) { vec2 o = vec2(.017, .004) * hz; c = mix(c, (px(w + o) + px(w - o)) * .5, hz * smoothstep(.004, .12, r)); } // dazed: you see double, less so in the middle
      c = mix(c, texture2D(b2, w).rgb * 0. + (px(w + vec2(.0022, 0.)) + px(w - vec2(.0022, 0.)) + px(w + vec2(0., .0034)) + px(w - vec2(0., .0034)) + px(w + vec2(.0016, .0024)) + px(w - vec2(.0016, .0024))) / 6., foc * smoothstep(.06, .24, r));
      if (ln.z > .001 && hz < .02) { vec2 f = q * smoothstep(.10, .55, r) * .0028 * ln.z; c.r = mix(c.r, px(w + f).r, .85); c.b = mix(c.b, px(w - f).b, .85); } // colours part slightly at the rim of the glass
      c += texture2D(b1, w).rgb * .4 + texture2D(b2, w).rgb * .55 + texture2D(ry, w).rgb * k.w; c *= k.y;
      c = c * (1. + c * .12) / (1. + c * .34); float l = dot(c, vec3(.25, .6, .15)); c = mix(vec3(l), c, k.x); c += lo * (1. - smoothstep(0., .3, l)) * .16; c *= mix(vec3(1.), hi * 1.12, smoothstep(.15, .8, l) * .75);
      c = mix(c, c * c * (3. - 2. * c), .42 * step(max(c.r, max(c.g, c.b)), 1.)); c *= 1. - k.z * smoothstep(.08, .55, r);
      if (ln.z > .001) { float e = smoothstep(.16, 1.5, dot(q * q, vec2(4.4, 2.6))); vec3 d = c * mix(vec3(1.), c * .35 + vec3(.40, .43, .49), e); c = mix(c, d, ln.z * .9); } // the surround: the scene's own colours, a little deeper and cooler toward the rim, never black
      c = clamp(c, 0., 1.); gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(.41667)) - .055, step(.0031308, c)), 1.); }`,
    { t: { value: null }, b1: { value: null }, b2: { value: null }, ry: { value: null }, lo: { value: new T.Color() }, hi: { value: new T.Color() }, k: { value: new T.Vector4(1.1, 1, .5, .4) }, asp: { value: 1.6 }, foc: { value: 0 }, ln: { value: new T.Vector3() }, hz: { value: 0 } });
  p.size = (w, h) => { const z = (t, k) => t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); z(p.main, 1); p.a.forEach(t => z(t, 4)); p.b.forEach(t => z(t, 12)); z(p.ray, 4); };
  return p;
};
const sunV = () => sunV.v || (sunV.v = V()), sunDir = new T.Vector3(.5, .45, .35).normalize(); // where the sun (or moon) stands
const unbend = v => window.FPV && post ? FPV.unbend(v) : v; // where the headset lens shows a point
// Short shutter in screen space. Discard camera cuts and long frame gaps.
let shutter;
function motionSample(view) {
  if (view || calm || state !== 'play' || going || cine) { shutter = null; return null; }
  const m = shutter ||= { time: 0, pos: new T.Vector3(), local: new T.Vector3(), inv: new T.Quaternion(),
    a: new T.Vector3(), b: new T.Vector3(), turn: new T.Vector3(), swing: new T.Vector2(), line: new T.Vector4() };
  const now = performance.now(), dt = now - m.time, rot = cam.rotation;
  const valid = m.time && dt > 0 && dt < 85 && m.pos.distanceToSquared(cam.position) < 2;
  m.turn.set(0,0,0); m.swing.set(0,0);
  const rate = 1000 / Math.max(5,dt);
  if (valid) {
    const dx = angDiff(rot.y,m.yaw), dy = rot.x-m.pitch;
    m.local.subVectors(cam.position,m.pos).applyQuaternion(m.inv.copy(cam.quaternion).invert());
    if (Math.abs(dx)+Math.abs(dy)<.28)
      m.turn.set(dx - m.local.x*.09, -dy - m.local.y*.09, -m.local.z*.16).multiplyScalar(rate*.62).clampLength(0,1.25);
  }
  m.time=now; m.yaw=rot.y; m.pitch=rot.x; m.pos.copy(cam.position);
  const drawn = hero && hero.base && hero.tip && (!fp() || !FPV.away);
  if (drawn) {
    hero.base.getWorldPosition(m.a).project(cam); hero.tip.getWorldPosition(m.b).project(cam);
    const x = m.a.x*.15 + m.b.x*.35 + .5, y = m.a.y*.15 + m.b.y*.35 + .5;
    if (valid && m.drawn && m.a.z<1 && m.b.z<1 && Math.abs(x-m.x)+Math.abs(y-m.y)<1) {
      m.swing.set(x-m.x,y-m.y).multiplyScalar(rate*1.35).clampLength(0,2.25);
      m.line.set(m.a.x,m.a.y,m.b.x,m.b.y).multiplyScalar(.5).addScalar(.5);
    }
    m.x=x; m.y=y;
  }
  m.drawn=!!drawn;
  return m;
}
const present = (view = null) => { const scn = view ? view.scene : scene, eye = view ? view.cam : cam; if (!view && window.MARKERS && world) MARKERS.tick({ doors: outside() && !!window.INDOORS, save: S, time, scene, cam, talking, cine, foes: online() ? [...foes, ...WATCH.theirs()] : foes, party: online() ? [...party, ...PALS.ghosts()] : party, npcs, folk: outside() ? online() ? CITY.folk.filter(c => !c.hot) : CITY.folk : indoors() ? INDOORS.folk : [], tam: cave || indoors() ? null : world.userData.tam || null }); if (!view && indoors() && state !== 'title') INDOORS.outlook(); // scene -> bright areas -> two blurs + shafts -> graded frame
  if (airy()) { const h = view ? 0 : HIT.daze; let sunIn = 0; if (!view && !cave && !indoors()) { const s = sunV().copy(sunDir).multiplyScalar(400).add(cam.position).project(cam); sunIn = s.z < 1 ? clamp(1.35 - Math.hypot(s.x, s.y) * .8, 0, 1) * sky.material.uniforms.k.value : 0; } post.final.uniforms.foc.value = view ? 0 : lerp(post.final.uniforms.foc.value, cine || state === 'pause' || state === 'title' ? 1 : .22, .12);
    present.info = AIR.render({ motion: motionSample(view), scene: scn, cam: eye, view: !!view, grade: GRADE[view ? 0 : S.isle], sun: sunIn, haze: h, focus: post.final.uniforms.foc.value, lens: view || !window.FPV ? [0, 0, 0] : FPV.lens }); if (window.SMOOTH) SMOOTH.hold(); return; }
  if (!post) { ren.render(scn, eye); if (window.SMOOTH) SMOOTH.hold(); return; } const p = post, G2 = GRADE[view ? 0 : S.isle], draw = (m, t) => { p.q.material = m; ren.setRenderTarget(t); ren.render(p.sc, p.c); };
  ren.setRenderTarget(p.main); ren.render(scn, eye); present.info = Object.assign({}, ren.info.render); p.bright.uniforms.t.value = p.main.texture; draw(p.bright, p.a[0]);
  const bl = (src, l) => { const b = p.blur.uniforms; b.t.value = src.texture; b.d.value.set(1 / l[0].width, 0); draw(p.blur, l[1]); b.t.value = l[1].texture; b.d.value.set(0, 1 / l[0].height); draw(p.blur, l[0]); }; bl(p.a[0], p.a); bl(p.a[0], p.b); bl(p.b[0], p.b);
  const s = sunV().copy(sunDir).multiplyScalar(400).add(cam.position).project(cam), vis = cave || indoors() ? 0 : !view && s.z < 1 ? clamp(1.5 - Math.hypot(s.x, s.y) * .55, 0, 1) : 0, f = p.final.uniforms;
  if (vis > 0) { p.shaft.uniforms.t.value = p.main.texture; p.shaft.uniforms.s.value.set(s.x * .5 + .5, s.y * .5 + .5); draw(p.shaft, p.ray); }
  f.t.value = p.main.texture; f.b1.value = p.a[0].texture; f.b2.value = p.b[0].texture; f.ry.value = p.ray.texture; f.lo.value.set(G2[0]); f.hi.value.set(G2[1]); { const z = f.hz.value = view ? 0 : HIT.daze; f.k.value.set(G2[2] * (1 - .45 * z), G2[3], .5 + .45 * z, vis * .42); } f.asp.value = vw / vh; if (view || !window.FPV) f.ln.value.set(0, 0, 0); else f.ln.value.fromArray(FPV.lens); f.foc.value = view ? 0 : lerp(f.foc.value, cine || state === 'pause' || state === 'title' ? 1 : .22, .12); draw(p.final, null); if (window.SMOOTH) SMOOTH.hold();
};

/* Staged shots. While one plays the world holds its breath; any key or click skips it. */
let cine = null; const shot = V(), aim = V();
const bars = on => document.body.classList.toggle('cine', on);
const play = (k, o, dur, done) => { if (calm) { done && done(); return; } cine = { k, o, t: 0, dur, done, a: Math.atan2(P.x - o.x, P.z - o.z), back: state }; bars(true); if (k !== 'fall') VX.hush(); sayT = 0; $('say').style.opacity = 0; if (k !== 'fall') { state = 'cut'; P.spd = 0; P.mv = null; P.dodge = 0; P.hop = 0; guardOn(false); } };
const endCine = () => { const c = cine; if (!c) return; if (duelRing) duelRing.visible = true; cine = null; bars(false); if (c.k !== 'fall' && state === 'cut') state = 'play'; look.x = undefined; look.z = undefined; look.y = undefined; banT = .01; c.done && c.done(); };
const skipCine = () => { if (cine && cine.t > .35 && cine.k !== 'won') { cine.t = cine.dur; return true; } };
let camHeld = false; // the picture stays where a talk put it, also while the world goes on behind a window
const cineCam = () => {
  if (duelRing) duelRing.visible = cine.k !== 'duel';
  const c = cine, o = c.o, p = clamp(c.t / c.dur, 0, 1), e = smooth(p), y = height(o.x, o.z), T2 = o.tall || 2, at = (r, a, h) => shot.set(o.x + Math.sin(a) * r, 0, o.z + Math.cos(a) * r).setY(Math.max(height(shot.x, shot.z) + .35, y + h));
  if (c.k === 'boss') { if (p < .45) { const q = smooth(p / .45); at(lerp(7, 5.6, q) * (o.B.top === 'ox' ? 1.35 : 1), c.a + (o.B.top === 'ox' ? -.6 : .75), .7); aim.set(o.x, y + lerp(1.2, T2 * .72, q), o.z); } else { const q = smooth((p - .45) / .55); at(lerp(9, 13.5, q), c.a - .32 + q * .2, lerp(1.6, 3.6, q)); aim.set(lerp(o.x, P.x, .12), y + T2 * .55, lerp(o.z, P.z, .12)); } }
  else if (c.k === 'duel') { const mx = (o.x + P.x) / 2, mz = (o.z + P.z) / 2; if (p < .5) { const q = p * 2; at(1.75, c.a + .5 - q * .3, 1.55); aim.set(o.x, y + 1.5, o.z); } else { const q = smooth((p - .5) * 2), a = c.a + 1.57 - q * .35; shot.set(mx + Math.sin(a) * lerp(4.6, 5.6, q), 0, mz + Math.cos(a) * lerp(4.6, 5.6, q)); shot.y = Math.max(height(shot.x, shot.z) + .5, y + .75); aim.set(mx, y + 1.15, mz); } }
  else if (c.k === 'won') { const a = Math.atan2(o.x - P.x, o.z - P.z) + .55 - e * .3; shot.set(P.x + Math.sin(a) * 2.7, 0, P.z + Math.cos(a) * 2.7); shot.y = Math.max(height(shot.x, shot.z) + .4, P.y + 1.15); aim.set(P.x, P.y + 1.3, P.z); }
  else if (CHESTS && c.k.startsWith('chest')) CHESTS.shot(c, p, shot, aim, vw, vh);
  else { at(lerp(10, 12.5, e), c.a + .5 + e * .7, lerp(1.4, 4, e)); aim.set(o.x, y + lerp(T2 * .55, 1, e), o.z); }
  const s = calm ? 0 : shake * .25; cam.position.set(shot.x + rand(s, -s), shot.y + rand(s, -s), shot.z); cam.lookAt(aim); sky.position.copy(cam.position); const f = (c.k === 'duel' && p < .5 ? 34 : 44) + (vw < vh ? 16 : 0); if (Math.abs(cam.fov - f) > .01) { cam.fov = f; cam.updateProjectionMatrix(); }
};
const talkShot = c => { // over the hero's shoulder, companion in focus
  camHeld = true; if (window.FPV) FPV.whole();
  const a = Math.atan2(P.x - c.x, P.z - c.z); if (dist(P, c) < 1.9) { P.x = c.x + Math.sin(a) * 1.9; P.z = c.z + Math.cos(a) * 1.9; P.y = height(P.x, P.z); hero.g.position.set(P.x, P.y, P.z); } c.face = a; c.g.rotation.y = a; P.face = a + Math.PI; hero.g.rotation.y = P.face;
  const s = vw < vh ? .4 : .62, y = height(c.x, c.z); cam.position.set(c.x + Math.sin(a + s) * 2.05, y + 1.62, c.z + Math.cos(a + s) * 2.05); const k = vw < vh ? 0 : .22; cam.lookAt(c.x - Math.cos(a + s) * k, y + (vw < vh ? 1.04 : 1.2), c.z + Math.sin(a + s) * k); cam.fov = vw < vh ? 52 : 38; cam.updateProjectionMatrix(); sky.position.copy(cam.position); look.x = undefined; look.z = undefined; look.y = undefined;
};

/* ---------- Drawing ---------- */
const dummy = () => dummy.o || (dummy.o = new T.Object3D()), look = {}; let vw = 0, vh = 0, artEls = [];
const ICONS = ['<path class="f" d="M4 20A15 15 0 0 1 20 4 32 32 0 0 0 4 20Z"/><path d="M10 20A11 11 0 0 1 20 10"/>', '<path d="M20 4 9.5 14.500M7 12l5 5M8.500 15.500 4 20M20 4l-1.500 4.500-7 7M20 4l-4.500 1.500-7 7"/>', '<path d="M4 12a8 8 0 0 1 14-5.300M20 12a8 8 0 0 1-14 5.300M18.500 2.500v4.500H14M5.500 21.500V17H10"/><circle class="f" cx="12" cy="12" r="2"/>', '<path d="M12 2v13M7 10.500l5 5.500 5-5.500M3 20.500h18M4 15l-1.500-2M20 15l1.500-2"/>', '<circle class="f" cx="12" cy="6" r="3"/><circle class="f" cx="4.500" cy="8.500" r="2.200"/><circle class="f" cx="19.500" cy="8.500" r="2.200"/><path class="f" d="M7.500 20v-6.500a4.500 4 0 0 1 9 0V20ZM1 19v-4.500a3.300 3 0 0 1 5.300-2.300V19ZM23 19v-4.500a3.300 3 0 0 0-5.300-2.300V19Z"/>', '<path d="M9 3h6M10 3v6a6.300 6.300 0 1 0 4 0V3"/><path class="f" d="M7 14.500h10a5 5 0 0 1-10 0Z"/>'];
const slantHTML = icon => `<svg class="dia" viewBox="0 0 72 72" aria-hidden="true"><path class="bg" d="M23 8H73L49 64H-1Z"/><path class="in" d="M25.600 12H67L46.400 60H5Z"/><g transform="translate(21 21) scale(1.25)">${icon}</g></svg>`;
const supIcon = id => { const a = (window.GEAR_ART || {})[id]; return a ? `<image href="${a}" x="-6" y="-6" width="36" height="36"/>` : SUPPLIES.get(id).kind === 'potion' ? ICONS[5] : '<path d="M3 14a9 6.500 0 0 1 18 0c0 3-1.500 4.500-3 4.500H6c-1.500 0-3-1.500-3-4.500Z"/><path d="M8.500 9.500l2 4M13 8.500l2 4"/>'; }; // the picture from the bag
const supHTML = (id, n) => slotHTML('art' + n, SUPPLIES.get(id).name, KL(HOTBAR.KEYS[n]), supIcon(id)).replace('class="art"', 'class="art sup"').replace('</button>', '<b></b></button>');
const slotHTML = (id, name, key, icon, none) => `<button class="art${none ? ' none' : ''}" id="${id}" aria-label="${name}" title="${name}">${slantHTML(icon)}<span class="cool"><i></i></span><kbd>${key}</kbd></button>`;
const drawArts = () => {
  $('arts').innerHTML = S.bar.map((i, n) => SUPPLIES.is(i) ? supHTML(i, n) : slotHTML('art' + n, i === null ? 'Empty slot' : ARTS[i].name, KL(HOTBAR.KEYS[n]), i === null ? '' : ICONS[i], i === null)).join('') + (spendable() ? `<button id="sp">${plural(points())}<b>${KL('KeyK')}</b></button>` : '');
  const press = (e, f) => { e.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); f(); }; return e; }; artEls = S.bar.map((i, n) => press($('art' + n), () => useSlot(n))); if ($('sp')) press($('sp'), () => skillTree());
};
const plural = n => n + (n === 1 ? ' skill point' : ' skill points');
const skillTree = () => {
  const first = !S.tutorials.firstSkill && points() > 0 && !S.skills.some(n => n > 0) && !S.traits.some(n => n > 0);
  openMenu(first ? 'firstskill' : 'skills');
}; // a page of the character menu, see hotbar.js
const learn = i => { if (!canLearn(i)) return sfx.no(); S.skills[i]++; if (!S.tutorials.firstSkill) S.tutorials.skillDrag = i; S.tutorials.firstSkill = true; S.tutorials.skillPending = false; sfx.level(); store(); drawArts(); MENU.refresh(); };
const grow = i => { if (!canGrow(i)) return sfx.no(); const h = maxHp(), e = maxEn(); S.traits[i]++; S.tutorials.firstSkill = true; S.tutorials.skillPending = false; P.hp += maxHp() - h; P.en += maxEn() - e; sfx.level(); store(); drawArts(); MENU.refresh(); }; // new health and stamina arrive full
/* Face portraits, photographed once each from the game's own characters. */
const faces = {};
const portrait = d => {
  if (d.id === 'hero' && window.HERO_DATA && HERO_DATA.portrait) return HERO_DATA.portrait;
  if (faces[d.id]) return faces[d.id]; const N = 160, sc = new T.Scene(), c = makeFolk(d), k = new T.PerspectiveCamera(17.5, 1, .1, 20), l = new T.DirectionalLight(0xffffff, .7), rt = new T.WebGLRenderTarget(N, N, { samples: ren.capabilities.isWebGL2 ? 4 : 0 });
  l.position.set(1.2, 3, 3); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.normalBias = .02; Object.assign(l.shadow.camera, { left: -1, right: 1, top: 2, bottom: -1, far: 9 }); sc.fog = new T.Fog(0xffffff, 90, 100); sc.add(c.g, l, l.target, new T.HemisphereLight(0xffffff, 0xb0a8a0, .42)); c.pose(0, 0, {}); c.g.position.set(0, 0, 0); c.g.rotation.y = 0;
  const y = FOLK ? 1.585 : 1.62; if (FOLK) { k.fov = 16; k.updateProjectionMatrix(); } k.position.set(.42, y + .06, 1.35); k.lookAt(0, y, 0); const col = ren.getClearColor(new T.Color()).clone(), al = ren.getClearAlpha(), px = new Uint8Array(N * N * 4);
  ren.setClearColor(0, 0); ren.setRenderTarget(rt); ren.clear(); ren.render(sc, k); ren.readRenderTargetPixels(rt, 0, 0, N, N, px); ren.setRenderTarget(null); ren.setClearColor(col, al); rt.dispose(); l.shadow.dispose(); drop(c.g);
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N), srgb = v => v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055;
  for (let r = 0; r < N; r++) for (let q = 0; q < N * 4; q++) { const v = px[(N - 1 - r) * N * 4 + q]; im.data[r * N * 4 + q] = q % 4 === 3 ? v : srgb(v / 255) * 255; } x.putImageData(im, 0, 0); return faces[d.id] = cv.toDataURL();
};
let lastRoomObjective='', roomObjectiveTime=0;
function updateRoomObjective(room,goal,progress,dt){
  const popup=$('roomObjective');
  if(!cave || !room){
    lastRoomObjective='';
    roomObjectiveTime=0;
    popup.hidden=true;
    popup.style.opacity=0;
    return;
  }
  if(state!=='play' || cine || going || banT>0 || performance.now()<titleFadeUntil){
    popup.style.opacity=0;
    return;
  }
  const objective=room.id+'/'+goal;
  if(objective!==lastRoomObjective){
    lastRoomObjective=objective;
    roomObjectiveTime=4.5;
    popup.children[0].textContent=room.type;
    popup.hidden=false;
  }
  if(roomObjectiveTime>-.4){
    const text=[goal,progress].filter(Boolean).join('  •  ');
    if(popup.children[1].textContent!==text)popup.children[1].textContent=text;
    roomObjectiveTime-=dt;
  }
  popup.style.opacity=roomObjectiveTime>0?1:0;
  // Keep the container present during the fade, then remove it from the accessibility tree.
  if(roomObjectiveTime<=-.4)popup.hidden=true;
}
const prompting = v => { const e = $('prompt'); if (e.dataset.v === v) return; e.dataset.v = v; e.innerHTML = `<kbd data-k="KeyE">${KL('KeyE')}</kbd><span></span>`; e.lastChild.textContent = v; }; // the key and what it does
const txt = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const hud = new window.SAOHUD({ root: $('hud'), showParty: innerWidth > 700 && !matchMedia('(pointer:coarse)').matches });
const bossBar = new window.BOSSBAR($('hud'));
let nextRadar = 0;
const hudTick = (dt = 0) => {
  if (S.tutorials.skillPending && !S.tutorials.firstSkill && state === 'play' && P.hp > 0 && !cine && !going && !online()) {
    state = 'pause';
    unlock();
    guardOn(false);
    showPanel('Your first skill point', '<div class="questSheet skillPrompt"><h3>Press <kbd>' + KL('KeyK') + '</kbd> to open Skills</h3><p>You earned a skill point! Choose a skill, read its effect, and press Learn to spend your point.</p><footer><button data-a="resume">Later</button><button class="go" data-a="skill-open">Open Skills</button></footer></div>');
    S.tutorials.skillPending = false;
    store();
  }
 if (TUTOR && state === 'play') { TUTOR.tick(P, dt, inTown()); townT = townNow() && !cine && !going && !indoors() ? townT + dt : 0; if (townT > 1.2) { townT = 0; setTimeout(() => { if (state === 'play' && !cine && !going) greet(); }); } }
  hud.exp(S.xp, need()); if (window.BLOCK) BLOCK.sync(P.guard, dt);
  if (window.FPV) { if (hintT > 0 && state === 'play' && (hintT -= dt) <= 0) viewHint(0); txt('swB', FPV.away ? 'Draw sword' : 'Sword away'); $('swH').hidden = !(FPV.on || inTown() && !FPV.away); txt('swT', FPV.away ? 'Draw sword' : 'Put sword away'); }
  const i = S.isle, I = ISLES[i]; hud.sync([{ id: 'hero', name: 'Player', level: S.lvl, hp: P.hp, maxHp: maxHp(), en: P.en, maxEn: maxEn(), tired: time < (P.tired || 0) || (P.dry && P.rest > 0), winded: state === 'play' && (P.en < STAM.cost.s1 || time < (P.nope || 0)), coins: S.coin },
    ...party.map(c => ({ id: c.d.id, name: c.name, face: portrait(c.d), role: c.d.weapon[0].toUpperCase() + c.d.weapon.slice(1), level: S.lvl, hp: c.hp, maxHp: maxHp(), down: c.out > 0 })), ...(online() ? PALS.members() : [])]);
  const room=cave && run ? caveRoom() : null;
  const [qt, qn] = (inTown() ? CITY.goal(S) : duel ? ['Win the duel against ' + duel.name, ''] : S.open > i ? boss && !boss.deadT ? [`Defeat ${I.boss.name} again (level ${boss.B.lvl})`, '0 / 1'] : CHESTS && CHESTS.waiting() ? ['Open the treasure chest in the boss chamber', '0 / 1'] : [i < 3 ? 'Take the thread in the cave to ' + ISLES[i + 1].name : 'Take the last thread home', ''] : sealed() ? [`Reach level ${I.boss.entry} to open the boss chamber`, `${S.lvl} / ${I.boss.entry}`] : !found() ? [`Find the cave of ${I.boss.name}`, ''] : [`Defeat ${I.boss.name} (level ${I.boss.lvl})`, '0 / 1']);
  if(cave){
    const [goal,progress]=routeGoal(room)||[qt,qn];
    updateRoomObjective(room,goal,progress,dt);
  }else updateRoomObjective(null,'','',dt);
  const tracking=!cave&&!inTown()&&!indoors()&&!duel&&S.open<=i;
  txt('entranceProgress',tracking ? (found() ? '✓ Boss entrance on world map' :
    'Floor '+(i+1)+' boss entrance\nField kills   '+Math.min(S.kills[i],entranceTarget)+' / '+entranceTarget) : '');
  txt('questFloor',cave ? 'Floor '+(i+1) : '');
  const start = S.gear?.q?.boar;
  if (i === 0 && !duel && !cave && ['guide','inventory','loaf','gear','inn'].includes(CITY.tutorialStep(S))) {
    txt('questT', CITY.goal(S)[0]);
    txt('questN', '');
  } else if (i === 0 && !inTown() && !duel && !cave && start >= 0) {
    const count = Math.min(5, S.kills[0] - start);
    txt('questT', count === 5 ? 'Return to Captain Aldric at the south gate' : 'Defeat Tuskbacks on Fernreach');
    txt('questN', count + ' / 5');
  } else {
    txt('questT', qt);
    txt('questN', qn);
  }
  artEls.forEach((e, n) => { const k = S.bar[n]; if (k === null) return; if (SUPPLIES.is(k)) { const c = SUPPLIES.count(S, k), w = SUPPLIES.wait(k), b = e.lastChild; e.querySelector('i').style.height = (c || w ? w * 100 : 0) + '%'; e.classList.toggle('on', !!SUPPLIES.meal && SUPPLIES.meal.q.id === k); e.classList.toggle('off', !c); if (b.textContent !== String(c)) b.textContent = c; return; } const a = ARTS[k], has = S.skills[k] > 0, f = !has ? 0 : k === 4 ? 1 - P.link / 100 : P.cds[k] / cdOf(k); e.querySelector('i').style.height = f * 100 + '%'; e.classList.toggle('on', !!P.mv && P.key === (k === 4 ? 'link' : 'art' + k)); e.classList.toggle('off', !has || P.en < a.cost); e.classList.toggle('full', has && k === 4 && P.link >= 100); });
  const b = fightOn() ? boss : duel; bossBar.sync(b, b && b.boss ? { level: b.B.lvl, tag: b.rerun ? `Floor ${i + 1} Boss, last fight` : `Floor ${i + 1} Boss`, dt, signs: BOSSES.signs(b, b.wind > 0 || hazards.some(h => h.src === b)) } : { tag: 'Duel', dt });
  if (window.FPV) { const w = strolling(), sat = !!P.sit; document.body.classList.toggle('stroll', w); $('fpH').hidden = !w && !(hintT > 0); txt('fpN', w ? 'First person' : 'Third person'); $('sitH').hidden = !w && !sat; txt('sitT', sat ? 'Stand up' : 'Sit down'); txt('pS', sat ? 'Stand' : 'Sit'); }
  if (CHESTS) CHESTS.hud(near === 'chest', vw, vh); $('prompt').hidden = !near || near === 'chest' || (near === 'up' && (!touch || strolling())); if (near && near !== 'chest') prompting((near === 'door' ? 'Enter ' + townDoor.name : near === 'exit' ? 'Go outside' : near === 'bed' ? 'Rest in the bed' : near === 'locked' ? 'Locked. Ask Osric for a room' : near === 'bench' ? indoors() ? 'Sit down' : (CITY.seat(P) || {}).table ? 'Sit at the table' : 'Sit on the bench' : near === 'up' ? 'Stand up' : (near === 'hop' || near === 'cache') ? 'Open Chest' : near === 'stone' ? (stone.lit ? 'Use the waystone' : 'Unlock the waystone') : near === 'town' || near === 'passer' ? 'Talk to ' + (townNpc.name || 'the townsfolk') : near === 'npc' ? 'Talk to ' + nearNpc.name : near === 'shop' ? 'Talk to Tam the trader' : i < 3 ? 'Ride the thread to ' + ISLES[i + 1].name : 'Log out'));
  // Only the minimap canvas needs repainting at this cadence. Keep the HUD live.
  const now = performance.now();
  if (now < nextRadar) return;
  // If a near-shadow redraw is due, allow at most one short frame of slack.
  if (airy() && AIR.shadowDue && now-nextRadar < 10) return;
  nextRadar = now + 1000 / 30;
  const c = $('map').getContext('2d'); c.clearRect(0, 0, 264, 264); { const q = indoors() ? INDOORS.doorOf(INDOORS.id) : P; MAPS.ground(c, q); MAPS.corner(c, q); }
  c.save(); c.translate(132, 132); c.rotate(-P.face + Math.PI); c.fillStyle = '#fff'; c.strokeStyle = '#17383d'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -14); c.lineTo(9, 9); c.lineTo(-9, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
};
const fx = dt => {
  if (airy()) AIR.tick(dt); pMesh.visible = !airy(); const D = dummy(); if (pMesh.visible) for (let i = 0; i < PN; i++) { const p = parts[i]; if (p && p.l > 0) { p.l -= dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; D.position.set(p.x, p.y, p.z); D.rotation.set(p.l * 9, p.l * 7, 0); D.scale.setScalar(Math.max(0, p.l / p.m) * p.s); } else D.scale.setScalar(0); D.updateMatrix(); pMesh.setMatrixAt(i, D.matrix); } pMesh.instanceMatrix.needsUpdate = true;
  fades = fades.filter(f => { f.l -= dt; f.m.scale.setScalar(lerp(f.r, .6, f.l / f.t)); f.m.material.opacity = Math.max(0, f.l / f.t); if (f.l <= 0) drop(f.m); return f.l > 0; });
  if (P.mv) { hero.g.updateMatrixWorld(true); trail.unshift([hero.base.getWorldPosition(V()), hero.tip.getWorldPosition(V())]); if (trail.length > 13) trail.length = 13; } else trail.pop();
  const a = trailM.geometry.attributes, art = P.key && P.key[0] !== 's', c = art ? [2.2, 1.5, .5] : [.9, 1.7, 2]; for (let i = 0; i < 13; i++) { const q = trail[Math.min(i, trail.length - 1)], f = q && i < trail.length ? Math.pow(1 - i / 13, 1.5) * (fp() ? .38 : .85) : 0; for (let k = 0; k < 2; k++) { if (q) a.position.setXYZ(i * 2 + k, q[k].x, q[k].y, q[k].z); const g = f * (k ? 1 : .25); a.color.setXYZ(i * 2 + k, c[0] * g, c[1] * g, c[2] * g); } } a.position.needsUpdate = a.color.needsUpdate = true; trailM.visible = trail.length > 1 && !(EDGE && fp());
  if (EDGE) EDGE.tick(dt, { mv: P.mv ? P.look || P.key : '', t: P.mt, c: P.hold && P.hold.c >= 0 && state === 'play' ? clamp(P.hold.c / HEAVY.full, 0, 1) : -1, rush: P.mv && P.mv.dash ? 1 : P.mv && P.mv.leap && P.mt > .5 && P.mt < .8 ? .8 : 0, blade: hero.base && fp() && !FPV.away ? [hero.base.getWorldPosition(V()), hero.tip.getWorldPosition(V())] : null, calm });
  const v = V(); for (const n of numsPool) if (n.l > 0) { n.l -= dt; n.p.y += dt * (n.el.classList.contains('hvy') ? .6 : 1.5); unbend(v.copy(n.p).project(cam)); if (n.l <= 0 || v.z > 1) n.el.style.display = 'none'; else { n.el.style.transform = `translate(${(v.x + 1) * vw / 2}px,${(1 - v.y) * vh / 2}px) translate(-50%,-50%)`; n.el.style.opacity = Math.min(1, n.l * 3); } }
  { const e = locked && target && target.hp > 0 && state === 'play' ? target : null, l = $('lock').style; // red marker over the target you locked on to
    if (e) v.set(e.x, height(e.x, e.z) + (window.MARKERS ? MARKERS.lift(e, true) : (e.tall || 2) + .55), e.z).project(cam); unbend(v); if (!e || v.z > 1) l.display = 'none'; else { l.display = ''; l.transform = `translate(${(v.x + 1) * vw / 2}px,${Math.max(vw > 700 ? 110 : 270, (1 - v.y) * vh / 2)}px) translate(-50%,-50%)`; } }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').style.opacity = 0; if (banT > 0 && (banT -= dt) <= 0) {
    $('banner').style.opacity = 0;
    titleFadeUntil=performance.now()+400;
  }
  const hu = $('hurt').style; if (+hu.opacity > 0) hu.opacity = Math.max(0, hu.opacity - dt * 2);
};
const fpCam = dt => {
  if (keys.ArrowLeft) yaw += dt * 2.2; if (keys.ArrowRight) yaw -= dt * 2.2; if (keys.ArrowUp) pitch -= dt * 1.4; if (keys.ArrowDown) pitch += dt * 1.4;
  const e = locked && target ? target : null;
  if (e) { const d = dist(e, P), k = Math.min(1, dt * 9); yaw += angDiff(Math.atan2(P.x - e.x, P.z - e.z), yaw) * k; if (locked) pitch += (clamp(-Math.atan2(height(e.x, e.z) + (e.tall || 2) * .55 - P.y - 1.6, Math.max(d, 1.2)), -.5, .45) - pitch) * k * .6; }
  pitch = clamp(pitch, -1.3, 1.3); shake = Math.max(0, shake - dt * 1.3); $('fpX').className = inView(2.9) ? 'hot' : '';
  FPV.frame(dt, { P, pitFall: cave && P.jump && P.y < 0, yaw, pitch: pitch + HIT.pitch, roll: HIT.roll, shake, calm, time, combat: target && target.hp > 0 && dist(target, P) < 11, fov: (vw < vh ? 82 : 68) + (calm ? 0 : P.sprint && P.spd > 8 ? 7 : 0) + (calm ? 0 : (P.mv && P.mv.dash ? 12 : P.dodge > 0 ? 4 : P.hold && P.hold.c >= 0 ? -6 * clamp(P.hold.c / HEAVY.full, 0, 1) : 0) + (EDGE ? EDGE.zoom : 0)) });
  FPV.threats(alive().filter(q => q.wind > 0 && dist(q, P) - q.rad < 12), yaw, P, vw, vh); sky.position.copy(cam.position);
};
const bared = () => { if (window.SOULS && inTown()) SOULS.swing(P, CITY.folk); }; // people mind a drawn blade inside the walls
const sword = () => { if (!window.FPV || HIT.out > 0 || state !== 'play' || P.mv || P.guard || P.dodge > 0) return; if (indoors() && FPV.away) return noFight(); FPV.sheathe(!FPV.away); if (!FPV.away) bared(); FPV.away ? noise(.22, 2600, .10) : tone(1500, .16, 'triangle', .05, 2600); }; // X, or its button on phones. Attacking or guarding draws it by itself
let hintT = 0; const viewHint = s => { hintT = s; $('fpH').hidden = !(s > 0); };
const firstTime = () => { if (!window.FPV) return; setFP(true); pitch = .04; FPV.sheathe(inTown(), true); viewHint(30); }; // a new game opens through his eyes
const setFP = v => { if (!window.FPV || (!v && !toThird())) return; if (!v) { P.guard = 0; P.want = 0; P.queue = 0; locked = false; if (P.mv && !P.mv.safe) { P.mv = null; P.hop = 0; } } viewHint(0); FPV.set(v); pitch = v ? pitch * .3 : clamp(pitch, .15, .6); sfx.dodge(); }; // V, the View button on phones, or the pause menu
const camTick = dt => {
  if (CHESTS && CHESTS.isOpen) return; // the picture of the open chest stays behind the reward window
  if (window.FPV && FPV.sync(dt)) return fpCam(dt);
  if (cine) return cineCam();
  if (state === 'title') { const a = Math.PI + .5 + Math.sin(time * .1) * .5; cam.position.set(P.x + Math.sin(a) * 3.9, P.y + 1.15, P.z + Math.cos(a) * 3.9); const w = vw > 700 ? 1.15 : 0; cam.lookAt(P.x - Math.cos(a) * w, P.y + 1.25, P.z + Math.sin(a) * w); sky.position.copy(cam.position); return; }
  if (keys.ArrowLeft) yaw += dt * 2.2; if (keys.ArrowRight) yaw -= dt * 2.2; if (keys.ArrowUp) pitch += dt; if (keys.ArrowDown) pitch -= dt;
  if (locked && target) yaw += angDiff(Math.atan2(P.x - target.x, P.z - target.z), yaw) * Math.min(1, dt * 4.5);
  pitch = clamp(pitch, -.12, 1.15); const big = fightOn(), dd = big ? 10.5 : duel ? 6.4 : P.sit ? 3.7 : 5.9, k = Math.min(1, dt * 14);
  look.x = look.x === undefined ? P.x : lerp(look.x, P.x, k); look.z = look.z === undefined ? P.z : lerp(look.z, P.z, k); look.y = look.y === undefined ? P.y : lerp(look.y, P.y + P.hop * .5 - (P.sit ? P.sit.bench ? .35 : .65 : 0), k); look.d = lerp(look.d || 6.8, dd, Math.min(1, dt * 2));
  if (cave || outside() || indoors()) { const l = (cave ? CAVES : indoors() ? INDOORS : CITY).camDist(look.x, look.y + 1.6, look.z, Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch), dd); if (l < look.d) look.d = l; }
  const h = Math.cos(pitch) * look.d; shake = Math.max(0, shake - dt * 1.3); const s = calm ? 0 : shake * .35, x = look.x + Math.sin(yaw) * h, z = look.z + Math.cos(yaw) * h;
  { const base = (vw < vh ? 66 : 50) + (calm ? 0 : (P.mv && P.mv.dash ? 7 : P.dodge > 0 ? 3 : 0) + (duel ? -3 : 0)); if (Math.abs(cam.fov - base) > .05) { cam.fov = lerp(cam.fov, base, Math.min(1, dt * 8)); cam.updateProjectionMatrix(); } }
  cam.position.set(x + rand(s, -s), Math.max(look.y + 1.6 + Math.sin(pitch) * look.d, height(x, z) + .5) + rand(s, -s), z); cam.lookAt(look.x, look.y + (big ? 2.1 : 1.6), look.z); HIT.cam(cam); sky.position.copy(cam.position);
};
// The sun's shadows move along with you in whole steps of their own picture, or their edges would crawl over the ground as you walk
// In the city the sun itself moves. The grid then turns around you, not around a far point, and only your own steps are counted: a and b
const stA = V(), stB = V(), stC = V(), stP = V(), stO = { a: 0, b: 0 }, steady = () => { const c = sun.shadow.camera, g = (c.right - c.left) / sun.shadow.mapSize.x, L = stA.subVectors(sun.position, sun.target.position).normalize(), R = stB.set(L.z, 0, -L.x).normalize(), Up = stC.crossVectors(L, R), x = P.x - stP.x, y = P.y - stP.y, z = P.z - stP.z; stP.set(P.x, P.y, P.z);
  let a = stO.a + x * R.x + z * R.z, b = stO.b + x * Up.x + y * Up.y + z * Up.z; a -= Math.round(a / g) * g; b -= Math.round(b / g) * g; stO.a = a; stO.b = b;
  [sun.position, sun.target.position].forEach(v => v.addScaledVector(R, -a).addScaledVector(Up, -b)); };
const render = dt => { HIT.frame(dt); if (state === 'pause' && camHeld) fx(dt); else if (fp()) { camTick(dt); fx(dt); } else { fx(dt); camTick(dt); } if (outside()) sun.position.set(P.x + sunDir.x * 120, P.y + sunDir.y * 120, P.z + sunDir.z * 120); else if (!indoors()) cave ? sun.position.set(P.x + 9, P.y + 40, P.z + 7) : sun.position.set(P.x + 32, P.y + 31, P.z + 22); if (indoors()) INDOORS.sunAt(sun); else sun.target.position.set(P.x, P.y, P.z); if (!indoors()) steady(); if (state !== 'title') hudTick(dt); WILDS.frame();
  if (window.VISTA) VISTA.frame(cam, dt);
  present(); };
let alive2 = false, last = 0, slow = 0, ratio = 1, lite = false, crawl = 0;
const thin = () => { if (!lite) return; if (joined()) { CITY.lite(); if (!cave && !indoors()) sunFor(true); } WILDS.lite(true); };
const size = () => { vw = innerWidth; vh = innerHeight; ren.setPixelRatio(ratio); ren.setSize(vw, vh, false); if (post) post.size(airy() ? 4 : vw * ratio, airy() ? 4 : vh * ratio); if (AIR) AIR.size(vw * ratio, vh * ratio); cam.aspect = vw / vh; cam.fov = vw < vh ? 66 : 50; cam.updateProjectionMatrix(); };
// the hero wears what is equipped. Checked every frame, so the bag, the shops and a loaded game all show at once; each item is only downloaded when it is first worn
let dressed = ''; const dress = () => { const q = S && S.gear, a = q ? q.ai || 0 : 0, w = q ? q.wi || 0 : 0, k = a + '/' + w; if (k === dressed || !window.HERO_GEAR || !hero || !hero.model) return; dressed = k; (hero.wears = hero.wears || HERO_GEAR(T, hero.model)).wear('a' + a, 'w' + w); };
const fpsE = $('fps'); let fpsT = 0, fpsN = 0; const fps = t => { fpsN++; if (t - fpsT < 500) return; if (t - fpsT < 2000) fpsE.textContent = Math.round(fpsN * 1000 / (t - fpsT)) + ' FPS'; fpsT = t; fpsN = 0; };
// When the game runs slowly it gives up what you notice least, one thing at a time: extra sharpness first, how far the grass stands last
let eased = 0; const ease = () => {
  if (ratio > 1.2) { ratio = Math.max(1.2, ratio * .84); size(); } else if (airy() && AIR.lower()) { /* clouds and light beams, one step simpler */ } else if (ratio > .75) { ratio = Math.max(.75, ratio * .88); size(); } else if (!lite) { lite = true; thin(); if (post) { post.main.dispose(); post.main.samples = 0; } } else return;
  slow = .0165; eased = time; };
const frame = t => {
  requestAnimationFrame(frame); fps(t); const raw = (t - last) / 1000; last = t; let dt = clamp(raw, 0, .05); if (readying) return; if (online()) PALS.frame();
  if(state==='dead')updateBossWait(dt);
  crawl = raw >= .12 && raw < 1.5 && state === 'play' && !going ? crawl + 1 : 0; if (crawl > 12 && airy()) { crawl = 0; AIR.lower(); }
  if (raw < .2 && document.visibilityState === 'visible') { slow = lerp(slow, raw, .02); if (state === 'play' && slow > .0206 && time > 6 && time - eased > 2) ease(); }
  dress(); if (state === 'title' && TITLE.still) return; const onward = live(); if (onward !== alive2) document.body.classList.toggle('live', alive2 = onward);
  if (onward) { rdt = dt; if (!P.jump) P.hop = 0; P.mv = null; P.spd = P.dodge = 0; stop = slowT = 0; tick(dt); if (state !== 'pause') return; // with friends the world never stops for a menu
    if (MENU.isOpen) { fx(dt); MENU.frame(dt); MENU.behind(); rdt = 0; return present(MENU); } if (talking) { talking.pose(0, dt, window.SOULS ? SOULS.stance(talking.d ? talking.d.id : talking.npc.id) : { look: 0 }); hero.pose(0, dt, {}); } render(dt); rdt = 0; return; }
  if (MENU.isOpen) { time += dt; windU.value = time; MENU.frame(dt); return present(MENU); }
  if (state === 'pause') { if (CHESTS && CHESTS.isOpen) { time += dt; windU.value = time; CHESTS.tick(dt); fx(dt); hero.pose(0, dt, {}); party.forEach(c => c.pose(0, dt, {})); } if (talking) { time += dt; windU.value = time; talking.pose(0, dt, window.SOULS ? SOULS.stance(talking.d ? talking.d.id : talking.npc.id) : { look: 0 }); if (window.CHATTER && inTown()) CHATTER.hum(dt, P, indoors() ? INDOORS.folk : CITY.folk, CITY.night); hero.pose(0, dt, {}); tickMotes(dt); if (airy()) AIR.tick(dt); } present(); return; }
  rdt = dt; if (online() && PALS.around()) { stop = Math.min(stop, .04); slowT = 0; } // no slow motion while a friend is in the same fight
  if (stop > 0) { stop -= dt; dt *= .06; } else if (slowT > 0) { slowT -= dt; dt *= lerp(1, .32, clamp(slowT / .16, 0, 1)); } else if (cine && cine.k === 'fall') dt *= .45; tick(dt); render(dt); rdt = 0;
};

/* ---------- Screens and input ---------- */
let touch = matchMedia('(pointer:coarse)').matches; const view = $('view');
const lock = (again = true) => { if (touch || !view.requestPointerLock || document.pointerLockElement === view) return; try { const p = view.requestPointerLock(); p && p.catch && p.catch(() => { if (again) setTimeout(regrab, 1300); }); } catch (e) {} }; // for a second after Escape the browser says no, so it asks once more
const regrab = () => { if (state === 'play' && !going) lock(false); }; // playing with a free mouse: takes it back without a click
const unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); };
const setTouch = () => { document.body.classList.toggle('tch', touch); $('touch').hidden = !touch || state === 'title'; };
const showPanel = (h, html) => { $('panel').classList.toggle('talk', !!talking); document.body.classList.toggle('cine', !!talking || !!cine); $('pH').textContent = h; const body = $('pB');
  body.className = html.includes('class="asks"') ? 'questSheet conversation' : '';
  body.innerHTML = html;
  body.scrollTop = 0; $('panel').hidden = false; const b = $('pB').querySelector('button:not(:disabled)'); b && b.focus(); };
// Escape resumes without grabbing the mouse yet: the browser drops the grab on that same key press, which would reopen the menu. Letting go of Escape grabs it, or else the next key.
let slung = false; const resume = (grab = true) => { P.hold = null; camHeld = false; if (slung) { slung = false; FPV.sheathe(true, true); } if (panelVoice) { VX.hush(); panelVoice = false; } talking = null; if (MAPS.isOpen) MAPS.hide(); MENU.hide(); SHOP.hide(); if (TUTOR) TUTOR.hide(); bars(!!cine); $('panel').hidden = true; state = 'play'; for (const k in keys) keys[k] = false; view.focus(); if (grab) lock(); };
const pause = () => { if (state !== 'play') return; state = 'pause'; guardOn(false); unlock(); pausePanel(); };
const pausePanel = () => { showPanel(online() ? 'Menu' : 'Paused', (online() ? '<p>The game goes on while you are in here. Enemies leave you alone until you are back.</p>' : '') + `<div class="keys" style="margin:0 0 14px">${keysHTML()}</div><div class="keys" style="margin:0 0 20px;padding-top:12px;border-top:1px solid rgba(170,215,250,.25)">${S.bar.some(i => i !== null) ? S.bar.map((i, n) => i === null ? '' : `<span><b>${KL(HOTBAR.KEYS[n])}</b> ${SUPPLIES.is(i) ? `${SUPPLIES.get(i).name} (${SUPPLIES.count(S, i)})` : `${ARTS[i].name} (rank ${S.skills[i]})`}</span>`).join('') : `<span style="grid-column:1/-1">Your hotbar is empty. Fill it from your bag or the skill tree.</span>`}</div><div class="row"><button class="go" data-a="resume">Keep playing</button><button data-a="char">Character</button><button data-a="bag">Bag</button><button data-a="skills">Skill tree${ARTS.some((a, i) => canLearn(i)) ? ` (${points()})` : ''}</button><button data-a="map">Map</button><button data-a="sound">Sound${SOUND.st.all.on ? '' : ' (off)'}</button><button data-a="controls">Controls</button>${TUTOR ? '<button data-a="howto">How to play</button>' : ''}${AIR && AIR.able ? `<button data-a="gfx">Graphics: ${AIR.label}</button>` : ''}<button data-a="party">Party list: ${hud.showParty ? 'on' : 'off'}</button>${window.FPV ? `<button data-a="view">View: ${FPV.on ? 'first' : 'third'} person</button>` : ''}${PALS && PALS.ready() ? `<button data-a="mates">${online() ? 'Room ' + PALS.code : 'Play with friends'}</button>` : ''}<button data-a="title">Main menu</button></div>`); };
const controlsPanel = () => { showPanel('Controls', `<div class="cMenu">${CTRL.html()}</div><div class="row" style="margin-top:16px"><button class="go" data-a="paused">Back</button><button data-a="keysReset">Reset</button></div>`); CTRL.wire($('pB'), () => sfx.coin()); };
const soundPanel = () => {
  showPanel('Sound', SOUND.html() + '<div class="row" style="margin-top:16px"><button class="go" data-a="paused">Back</button><button data-a="soundReset">Reset</button></div>');
  const hear = () => { if (MUSIC) MUSIC.want(themeHere()); }; // music that was just turned on starts while the panel is still open
  SOUND.wire($('pB'), k => { hear(); if (k === 'voice') tell('tam', "Rest by the fire, you're fully healed."); else if (k !== 'music') sfx.hit(); });
};
const useStone = () => { // the first click wakes it, then the list opens. After that the list opens straight away
  if (wayT > 0) return; if (stone.lit) return wayMenu(); S.way.push(wayId()); stone.wake(); wayT = 1.3; store(); sfx.level(); bell(.35, 1); burst(stone.x, height(stone.x, stone.z) + 1.6, stone.z, 40, 0xc08cff, 6, .1, 3); banner('Waystone unlocked', 'You can now teleport to ' + wayName(wayId()), 2.4);
};
const wayMenu = () => { state = 'pause'; unlock(); guardOn(false); showPanel('Waystone', `<p>${S.way.length > 1 ? 'Choose where to teleport.' : 'Unlock more waystones and you can teleport between them.'}</p>` + ['town', 0, 10, 1, 11, 2, 12, 3, 13].filter(id => id === 'town' ? CITY : id < 10 || S.way.includes(id) || id === wayId()).map(id => { const has = S.way.includes(id), here = id === wayId(); return `<div class="ware"><div>${wayName(id)}<small>${has ? id === 'town' ? CITY.SUB : `Floor ${id % 10 + 1}. ` + (id >= 10 ? 'At the far end of the road' : ISLES[id].sub) : 'Go there and click its waystone to unlock it'}</small></div><button data-a="way-${id}" ${has && !here ? '' : 'disabled'}>${here ? 'You are here' : has ? 'Teleport' : 'Locked'}</button></div>`; }).join('') + '<div class="row" style="margin-top:16px"><button class="go" data-a="resume">Close</button></div>'); };
const warp = id => { if (S.way.includes(id) && id !== wayId()) travel(wayName(id), () => warpTo(id)); };
const warpTo = id => { id === 'town' ? enter(0, true) : enter(id % 10); stone = stones.find(q => q.id === id); P.x = stone.x + 2.2; P.z = stone.z + 1.6; P.y = height(P.x, P.z); party.forEach((c, k) => place(c, P.x + [1.5, .3, 2.6][k], P.z + [1, 1.9, 2][k], Math.PI)); resume(); arrive(); sfx.parry(); if (airy()) { AIR.pillar(P.x, P.y, P.z, 1.7, 14, 0x6fb8ff, 1.9, 1.5); AIR.ring(P.x, P.y, P.z, 5, 0x8fd0ff, 2.2, 1); AIR.shards(P.x, P.y + 1.2, P.z, 46, 0x7fc8ff, 4.5, .1); AIR.rise(P.x, P.y, P.z, 50, 0x9fdcff, 1.4, 3.6); } else burst(P.x, P.y + 1, P.z, 30, 0xc08cff, 4, .1, 3); const w = $('warp'); w.className = ''; void w.offsetWidth; w.className = 'on'; };
const inventoryLessonPrompt = () => {
  resume(false);
  state = 'pause';
  unlock();
  guardOn(false);
  showPanel('Open your inventory', '<div class="questSheet inventoryPrompt"><h3>Press <kbd>' + KL('KeyI') + '</kbd> to open your Bag</h3><p>Next, we’ll show you how to drag a potion onto your hotbar.</p><footer><button data-a="resume">Later</button><button class="go" data-a="inventory-open">Open Bag</button></footer></div>');
};
const startInventoryLesson = () => {
  resume(false);
  openMenu('practice');
};
const openMenu = tab => { if (state !== 'play') return; state = 'pause'; guardOn(false); unlock(); for (const k in keys) keys[k] = false; if (window.FPV) { slung = inTown() && FPV.away; FPV.whole(); FPV.sheathe(false, true); } MENU.show(tab); };
const useItem = id => { // from the bag: put on a sword or armor, or use a potion or food. True when it worked
  if (SUPPLIES.is(id)) return supply(id); const q = CITY.gearOf(S), i = +id.slice(1), k = id[0]; if (!q[k] || !q[k].includes(i)) return false;
  q[k + 'i'] = i; k === 'w' ? sfx.parry() : sfx.coin(); P.hp = Math.min(P.hp, maxHp()); party.forEach(c => { c.hp = Math.min(c.hp, maxHp()); }); store(); return true;
};
const openMap = () => { if (state !== 'play') return; if (indoors()) return say('Step outside to use the map.', 2.5); state = 'pause'; guardOn(false); unlock(); for (const k in keys) keys[k] = false; document.body.classList.add('mapOn'); MAPS.show(); };
const mapPhoto = (half, N, cx = 0, cz = 0) => { // the map's picture is the real place, photographed once from straight above without people
  const k = new T.OrthographicCamera(-half, half, half, -half, 1, 600), rt = new T.WebGLRenderTarget(N, N, { samples: ren.capabilities.isWebGL2 ? 4 : 0 }), px = new Uint8Array(N * N * 4), hid = [], hide = o => { if (o && o.visible) { o.visible = false; hid.push(o); } }; k.position.set(cx, 300, cz); k.up.set(0, 0, -1); k.lookAt(cx, 0, cz); see(true);
  [hero, ...foes, ...npcs, ...party, ...(online() ? PALS.ghosts() : []), ...(joined() ? CITY.folk : [])].forEach(c => { hide(c.g); hide(c.mark); }); if (airy()) AIR.hide(true); [sky, pMesh, trailM, ...(world.userData.tam ? [world.userData.tam.g] : [])].forEach(hide); world.traverse(o => { if (o.isSprite || o.isPoints) hide(o); }); const f = scene.fog, sc = sun.shadow.camera, was = [sc.left, sc.right, sc.top, sc.bottom, sc.far], frame6 = v => { [sc.left, sc.right, sc.top, sc.bottom, sc.far] = v; sc.updateProjectionMatrix(); }, bg = ren.getClearColor(new T.Color()).clone(), al = ren.getClearAlpha();
  const shoot = () => { const n = f.near, r = f.far, soft = sun.shadow.radius, s0 = sun.intensity, h0 = hemi.intensity; if (airy()) { sun.intensity *= .62; hemi.intensity *= 1.25; } sun.shadow.radius = 1; f.near = 5000; f.far = 6000; frame6([-half, half, half, -half, 900]); sun.position.copy(sunDir).multiplyScalar(420); sun.position.x += cx; sun.position.z += cz; sun.target.position.set(cx, 0, cz); sun.target.updateMatrixWorld(); WILDS.photo(k); ren.setClearColor(joined() ? 0x9cc7dc : ISLES[S.isle].fog, 1); ren.setRenderTarget(rt); ren.clear(); ren.render(scene, k); ren.readRenderTargetPixels(rt, 0, 0, N, N, px); ren.setRenderTarget(null); ren.setClearColor(bg, al); frame6(was); sun.shadow.radius = soft; sun.intensity = s0; hemi.intensity = h0; f.near = n; f.far = r; }; joined() ? CITY.daylight(P, shoot) : shoot(); rt.dispose(); hid.forEach(o => { o.visible = true; }); if (airy()) AIR.hide(false); see();
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N), lut = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055) * 255; });
  for (let r = 0; r < N; r++) for (let q = 0, a = (N - 1 - r) * N * 4, b = r * N * 4; q < N * 4; q += 4) { im.data[b + q] = lut[px[a + q]]; im.data[b + q + 1] = lut[px[a + q + 1]]; im.data[b + q + 2] = lut[px[a + q + 2]]; im.data[b + q + 3] = 255; } x.putImageData(im, 0, 0); return cv;
};
const sellItem = (id, n = 1) => {
  const paid = TRADE.sell(S, id, n);
  if (!paid) { sfx.no(); return false; }
  store(); sfx.coin(); return true;
};
const selling = again => ({ goods: TRADE.goods(S), sell: (id, n) => { if (sellItem(id,n)) again(); } }); // the shop screen's Sell side, the same with every shopkeeper (trade.js)
const SHOP = window.SKYSHOP, tamGoods = () => { // what Tam sells: items only. Rest, travel and parting ways are on his own card, honing is Dorn's work
  $('panel').hidden = true; SHOP.show({ name: "Tam's stall", coins: S.coin, items: SUPPLIES.LIST.filter(q => q.kind === 'potion' || q.tam).map(q => SUPPLIES.ware(S, q.id, q.id)).sort((a, b) => a.lock - b.lock || a.lvl - b.lvl),
  act: (id, n) => { if (!SUPPLIES.buy(S, id, n)) return sfx.no(); sfx.coin(); store(); tamGoods(); }, ...selling(tamGoods) });
};
const shop = () => {
  state = 'pause'; unlock(); P.hp = maxHp(); P.en = maxEn(); standing().forEach(c => { c.hp = maxHp(); });
  const w2 = c => `<div class="ware"><div>${c.name}<small>In your party. They go home to ${ISLES[c.d.isle].name} if you part ways</small></div><button data-a="bye-${c.d.id}">Part ways</button></div>`;
  showPanel("Tam's stall", `<p>Rest by the fire, you're fully healed.</p>`
    + party.map(c => w2(c)).join('') + (S.open ? `<div class="ware" style="display:block">Travel<div class="row" style="margin-top:8px">${ISLES.slice(0, Math.min(4, S.open + 1)).map((I, i) => `<button data-a="go${i}" ${i === S.isle ? 'disabled' : ''}>${I.name}</button>`).join('')}</div></div>` : '') + (CITY && S.isle ? `<div class="ware"><div>${CITY.NAME}<small>The first town, with shops, an inn and work for adventurers</small></div><button data-a="town">Go back</button></div>` : '') + '<div class="row" style="margin-top:16px"><button class="go" data-a="goods">See what\'s for sale</button><button data-a="resume">Leave</button></div>');
};
let townNpc = null, shopOpen = null, townDoor = null;
const sunFor = town => { // the city needs shadows from tall buildings, the isles keep their own light
  const c = sun.shadow.camera, far = airy() && !cave && !indoors(), r = far ? town ? 42 : 36 : town ? 58 : cave ? 32 : 52; // with the far shadows of atmos.js the near ones can be small and sharp
  Object.assign(c, { left: -r, right: r, top: r, bottom: -r, far: town || far ? 260 : cave ? 130 : 210 }); c.updateProjectionMatrix(); sun.shadow.radius = cave ? 1 : .72; const n = far ? lite ? 2048 : AIR.near : lite || cave ? 2048 : town ? 4096 : 3072; if (sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.set(n, n); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } sun.shadow.normalBias = town ? .07 : cave ? .04 : .05;
  if (far && !town) { const L = AIR.LIGHT[S.isle].sun, h = L[2] * Math.PI / 180, a = L[3] * Math.PI / 180; sunDir.set(Math.cos(h) * Math.sin(a), Math.sin(h), Math.cos(h) * Math.cos(a)); }
  else if (!town) sunDir.set(.5, .45, .35).normalize();
  if (!town) { sky.material.uniforms.k.value = 1; scene.fog.near = 26; scene.fog.far = 260; }
};
const X = { get S() { return S; }, sfx, save: () => store(), heal: () => { P.hp = maxHp(); P.en = maxEn(); standing().forEach(c => { c.hp = maxHp(); }); }, banner: (a, b, s) => banner(a, b, s), get shop() { return shopOpen; } };
const folkVoice = c => c.npc ? c.npc.id.replace(/^guard\d$/, 'guard') : (c.lady ? 'folk-f' : 'folk-m') + (c.tone ? '2' : '');
const showTownDialogue = () => {
  const [heading, body] = CITY.talk(talking, X);
  tell(folkVoice(talking), body.split('<div')[0]);
  showPanel(heading, body);
};
const showTownQuest = detail => {
  const body = CITY.questPanel(talking.npc, S, detail);
  if (body) showPanel(talking.npc.name, body);
  else showTownDialogue();
};
const townTalk = c => { if (window.CHATTER) CHATTER.stop(c); state = 'pause'; unlock(); guardOn(false); c.mark = c.mark || { visible: false }; talking = c; talkShot(c); if (c.tag) c.tag.visible = false; if (c.npc.id === 'linnet' && CITY.tutorialStep(S) === 'guide') {
    CITY.gearOf(S).q.metLinnet = true;
    store();
    showPanel('Linnet · City Guide', '<div class="questSheet conversation"><p>Welcome to the Town of Beginnings! The clock tower is the easiest landmark to find your way home.</p><p>The shopping district is east of the tower. You’ll find armour, swords, and potions there. The Sleeping Griffin inn is to the west, and the south gate leads to Fernreach.</p><p>Before you head out, let me show you how to keep a healing potion within reach.</p><footer><button class="go" data-a="linnet-continue">Continue</button></footer></div>');
  } else showTownQuest(false); };
const SOUL = window.SOULS;
const soulAct = a => { // something you said to a person in the city, a companion or Tam: see souls.js
  const c = talking, tam = !c, id = tam ? 'tam' : c.d ? c.d.id : c.npc.id, who = tam ? 'tam' : c.d ? id : folkVoice(c), t = SOUL.act(id, a);
  const reply = /^s-(ask-|tip-|dig|rude|sorry)/.test(a) ? '<div class="spokenChoice"></div>' : '';
  if (t) tell(who, SOUL.spoken(t)); const mid = t ? reply + SOUL.html(t) : [...$('pB').querySelectorAll(':scope > p')].map(p => p.outerHTML).join('');
  if (tam) return tamTalk(mid); if (c.d) return dialog(c, null, mid); const [h, b] = CITY.talk(c, X, mid); showPanel(h, b); };
const tamTalk = mid => { state = 'pause'; unlock(); showPanel('Tam the trader', mid + SOUL.choices('tam') + '<div class="row"><button class="go" data-a="shop">Trade or travel</button><button data-a="s-bye">Goodbye</button></div>'); };
const parting = () => { const c = talking, tam = !c, id = tam ? 'tam' : c.d ? c.d.id : c.npc.id, t = SOUL.bye(id), n = tam ? 'Tam' : c.d ? c.name : c.npc.name, who = tam ? 'tam' : c.d ? id : folkVoice(c); resume(); if (t) say(n + ': ' + t, 3, who, t); }; // a last word as you leave
const townAct = a => { if (a.startsWith('t-rest') && indoors()) return sleepTill(a); if (a.startsWith('t-shop-')) shopOpen = a.slice(7); const wasGearQuest = a.startsWith('t-a-') && CITY.tutorialStep(S) === 'gear';
  const p = CITY.act(a, X);
  if (wasGearQuest && S.gear.q.gearUpgrade) {
    SHOP.hide();
    return marketLesson();
  }
  if (!p) return resume(); if (p.items) { talking = null; bars(false); $('panel').hidden = true; document.body.classList.toggle('cine', !!cine); return SHOP.show(Object.assign(p, { coins: S.coin, act: (id, n) => townAct(n > 1 ? id + '-' + n : id) }, selling(() => townAct('t-shop-' + shopOpen)))); } talking = null; showPanel(p[0], p[1]); };
const enter = (i, town = false) => { clearFieldBatch(); clearHunters(); P.sit = null; if (indoors()) { INDOORS.leave(); if (townWorld) townWorld.visible = true; }
  S.isle = i; VX.hush(); VX.quiet(); S.town = town && joined(); cave = false; setFloor(i);
  if (FX) { FX.clear(); FX.revive(hero); } if (BOAR) BOAR.clear(); clearHaz(); foes.forEach(e => drop(e.g)); foes = []; boss = target = null; locked = false; if (buildIsle()) makeMotes(); raiseStones(); thin(); WATCH.reset();
  Object.assign(P, S.town ? CITY.SPAWN : joined() ? { x: CAMP.x + 11.5, z: CAMP.z - 3 } : { x: CAMP.x, z: CAMP.z - 6 }, { face: joined() && !S.town ? 1 : Math.PI, hp: maxHp(), en: maxEn(), mv: null, dodge: 0, hop: 0, guard: 0, spd: 0, inv: 1, seen: 9 }); P.y = height(P.x, P.z); WILDS.resetFoot(); P.ko = P.cheer = P.fl = P.land = P.busy = P.queue = 0; HIT.clear(); if (window.BLOCK) BLOCK.reset(); P.pf = undefined; pend = null; cine = null; bars(false); settle(); yaw = P.face - Math.PI; pitch = S.town ? .02 : .2; look.x = undefined; look.z = undefined; look.y = undefined; trail = [];
  setCave(false); for (let k = 0; k < FIELD; k++) spawnFoe(); populateDungeon();
  if (joined()) ['folk-m', 'folk-f', 'folk-m2', 'folk-f2', 'guard', ...new Set(CITY.folk.filter(c => c.npc).map(folkVoice))].forEach(w => VX.load(w));
  ['tam', ...S.party, ...(host(i) ? [host(i)] : []), ...(ISLES[i].boss.top === 'ox' ? [] : ['boss-' + ISLES[i].boss.top]), ...ISLES[i].foes.map(k => 'mob-' + k)].forEach(w => VX.load(w)); // voices for this isle
};
const arrive = () => { if (inTown()) { if (window.FPV) FPV.sheathe(true, true); banner(CITY.NAME, CITY.SUB, 3.6); say(party.length ? 'Shops are east of the clock tower. Fernreach is past the south gate, behind you.' : 'Linnet, the city guide, is waiting just ahead. The south gate is behind you.', 6); return store(); } banner(ISLES[S.isle].name, `Floor ${S.isle + 1}. ` + ISLES[S.isle].sub, 3.4); talk(ISLES[S.isle].hello, 7); store(); };
const interact = () => {
  if (state !== 'play' || !near) return; if (near === 'door') return goRoom(townDoor); if (near === 'exit') return goStreet(); if (near === 'bed') return bedPanel(); if (near === 'locked') { sfx.no(); return say('This room is locked. Osric at the bar can give you one.', 3); } if (near === 'bench' || near === 'up') return sitOrStand(); if (near === 'stone') return useStone(); if (near === 'chest') return CHESTS.open(); if (near === 'cache') return openCache(); if (near === 'hop') return WILDS.take(); if (near === 'town') return townTalk(townNpc); if (near === 'passer') { const v = folkVoice(townNpc), g = CITY.greet(townNpc, v), w = SOUL ? SOUL.spoken(g) : g; say(w, 2 + w.length * .07, v, w, townNpc.small ? 1.14 : 1); if (SOUL) $('say').innerHTML = SOUL.show(g); return; } if (near === 'shop') { if (!SOUL) return shop(); const t = SOUL.open('tam'); P.hp = maxHp(); P.en = maxEn(); standing().forEach(c => { c.hp = maxHp(); }); tell('tam', SOUL.spoken(t)); return tamTalk(SOUL.html(t)); } if (near === 'npc') return dialog(nearNpc);
  if (S.isle < 3) travel(ISLES[S.isle + 1].name, () => { enter(S.isle + 1); resume(); arrive(); }); else { state = 'pause'; unlock(); showPanel('You made it home', `<p>All four knots are cut. You ${party.length ? 'and ' + names() + ' log out side by side' : 'log out at last'}, at level ${S.lvl} with a +${honingRank()} blade.</p><p>Skyloom stays open. Your isles are still there if you want to go back.</p><div class="row"><button class="go" data-a="resume">Stay a while</button><button data-a="fresh">Start a new game</button></div>`); }
};
// tutorial.js: the welcome window on your first new game, and the fighting card at your first attack. Both freeze the game. Someone who is already level 3 is past the second one
const TUTOR = window.TUTOR, teach = (k, again, town) => { if (!TUTOR || (!again && TUTOR.seen(k, town))) return false; if (state === 'play') render(0); state = 'pause'; guardOn(false); unlock(); for (const q in keys) keys[q] = false; $('panel').hidden = true; TUTOR.show(k, town); return true; };
// the first visit to a town opens a window about it. A new town needs NAME, SUB and CARD like CITY has, and a line in townNow
const townNow = () => inTown() ? CITY : null, greet = () => { const t = townNow(); return !!t && !!t.CARD && !indoors() && teach('town', false, t); }; let townT = 0;
if (TUTOR) TUTOR.init({ progress: () => S.tutorials, save: store, town: greet, close: grab => resume(grab), sound: k => { if (k === 'tick') tone(1900, .05, 'sine', .035); else if (k === 'done') sfx.level(); else { tone(1320, .10, 'sine', .07); tone(1980, .22, 'sine', .05, 1980, .05); } } });
const begin = fresh => { TITLE.end(); firstTime(); initAudio(); $('title').hidden = true; $('hud').hidden = false; state = 'play'; drawArts(); setTouch(); arrive(); view.focus(); if (!fresh || !teach('hello', !online())) lock(); };
$('panel').onclick = ev => {
  const a = ev.target.dataset && ev.target.dataset.a; if (!a || ev.target.disabled) return;
  if (a === 'skill-open') { resume(false); return skillTree(); }
  if (a === 'inventory-open') return startInventoryLesson();
  if (a === 'open-journal') { resume(false); return openMenu('quests'); }
  if (a === 'linnet-continue' && talking?.npc?.id === 'linnet') return showTownQuest(true);
  if (a === 'quest-talk') return showTownDialogue();
  if (a === 'quest-list' || a === 'quest-detail') return showTownQuest(a === 'quest-detail');
  if (PALS && (a === 'mates' || a.startsWith('m-'))) return void PALS.act(a); if (a.startsWith('way-')) return warp(a === 'way-town' ? 'town' : +a.slice(4)); if (a === 's-bye') return parting(); if (a.startsWith('s-')) {
    const question = ev.target.textContent;
    soulAct(a);
    const line = $('pB').querySelector('.spokenChoice');
    if (line) line.textContent = question;
    return;
  } if (a === 'shop') return shop(); if (a.startsWith('t-')) {
    if (a === 't-q-inventory') {
      CITY.act(a, X);
      return inventoryLessonPrompt();
    }
    townAct(a);
    if (a === 't-q-inn') {
      if (CITY.night > .5 && !restedLeft() && !INDOORS.open) CITY.act('t-room', X);
      banner('A night at the Griffin', CITY.goal(S)[0], 4);
    }
    if (a === 't-q-boarpay' && CITY.tutorialStep(S) === 'gear') banner('New quest · Gear up', 'Visit Perrin east of the clock tower', 4);
    if (a === 't-q-loafdone') say('Next, meet Captain Aldric at the south gate.', 5);
    if (a === 't-q-boar' || a === 't-q-loaf') {
      const goal = a === 't-q-boar' ? 'Cross the south bridge into Fernreach' : 'Find Old Pell west of the clock tower';
      banner('Quest accepted', goal + ' · ' + KL('KeyL') + ' Quests', 3.5);
    }
    return;
  } if (a === 'town') return travel(CITY.NAME, () => { enter(0, true); resume(); arrive(); });
  if (a === 'duel') return startDuel(nearNpc); if (a === 'join') { join(nearNpc); return resume(); } if (a.startsWith('bye-')) { leave(a.slice(4)); return shop(); }
  if (a === 'skills') { resume(false); return skillTree(); }
  if (a === 'resume') resume(); if (a === 'revive') { if(waitingForBoss || state!=='dead')return; enter(S.isle, S.town); if (inTown() && window.FPV) FPV.sheathe(true, true); resume(); }
  if (a === 'map') { resume(false); return openMap(); } if (a === 'char' || a === 'bag') { resume(false); return openMenu(a); }
  if (a === 'party') { hud.toggleParty(); ev.target.textContent = 'Party list: ' + (hud.showParty ? 'on' : 'off'); }
  if (a === 'howto') return teach('hello', true); if (a === 'controls') return controlsPanel(); if (a === 'keysReset') return CTRL.reset($('pB')); if (a === 'title') { store(); return TITLE.back(); }
  if (a === 'sound') soundPanel(); if (a === 'paused') { VX.hush(); CTRL.done(); pausePanel(); } if (a === 'soundReset') { SOUND.reset($('pB')); if (MUSIC) MUSIC.want(themeHere()); }
  if (a === 'view') { const was = FPV.on; setFP(!FPV.on); ev.target.textContent = was && FPV.on ? 'In combat: first person only' : `View: ${FPV.on ? 'first' : 'third'} person`; render(0); }
  if (a === 'gfx') { AIR.next(); ev.target.textContent = 'Graphics: ' + AIR.label; }
  if (a === 'goods') return tamGoods();
  if (a.startsWith('go')) travel(ISLES[+a[2]].name, () => { enter(+a[2]); resume(); arrive(); }); if (a === 'fresh' && online()) PALS.leave(true); if (a === 'fresh') travel(CITY ? CITY.NAME : ISLES[0].name, () => { S = newSave({ den: S.den, spots: S.spots }); TUTOR?.resetPractice(); townT = 0; SUPPLIES.reset(); enter(0, true); drawArts(); resume(false); firstTime(); arrive(); }).then(() => { if (state === 'play' && !teach('hello', true)) lock(); });
};
const mute = () => say(SOUND.toggle() ? 'Sound on.' : `Sound off. Press ${KL('KeyN')} to turn it back on.`, 2.5); // N
const bindInput = () => {
  addEventListener('keydown', e => {
    if (e.code === 'KeyV' && e.repeat && window.FPV && FPV.on && !e.ctrlKey && !e.metaKey && !e.altKey) toThird(true);
    if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && state !== 'title') P.want || block(true);
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (cine && !e.repeat && skipCine()) return;
    if (!$('panel').hidden && $('pB').querySelector('.skillPrompt') && k === 'KeyK') {
      e.preventDefault();
      if (!e.repeat) { resume(false); skillTree(); }
      return;
    }
    if (!$('panel').hidden && $('pB').querySelector('.inventoryPrompt') && k === 'KeyI') {
      e.preventDefault();
      if (!e.repeat) startInventoryLesson();
      return;
    }
    if (TUTOR && TUTOR.isOpen) return TUTOR.key(e); if (MAPS.isOpen) return MAPS.key(e); if (MENU.isOpen) return MENU.key(e); if (SHOP.isOpen) return SHOP.key(e); if (CHESTS && CHESTS.isOpen) return CHESTS.key(e);
    if (state === 'pause') { if ((k === 'Escape' || k === 'KeyP') && !e.repeat) resume(k !== 'Escape'); return; } if (state !== 'play') return;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); keys[k] = true; if (e.repeat) return; if (k !== 'Escape' && k !== 'KeyP') regrab();
    if (HOTBAR.slot(k) >= 0) return useSlot(HOTBAR.slot(k));
    const f = { Space: jump, KeyG: dodge, KeyE: interact, Tab: lockOn, KeyM: openMap, KeyN: mute, KeyV: () => setFP(!FPV.on), KeyX: sword, KeyZ: sitOrStand, KeyJ: () => atkDown('key'), KeyK: () => skillTree(), KeyC: () => openMenu('char'), KeyL: () => openMenu('quests'), KeyI: () => openMenu('bag'), Escape: pause, KeyP: pause }[k]; f && f();
  });
  addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Escape') regrab(); if (e.code === 'KeyF') block(false); if (e.code === 'KeyJ') atkUp('key'); });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; P.padRun = 0; P.hold = null; block(false); });
  let held = false; document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === view; if (held && !on) pause(); held = on; if (on && state !== 'play' && !going) unlock(); });
  addEventListener('contextmenu', e => e.preventDefault());
  let drag = null; const turn = (x, y, s) => { [x, y] = CTRL.turn(x, y); if (!locked) yaw -= x * s; pitch += y * s; };
  const facing = q => Math.abs(angDiff(Math.atan2(q.x - P.x, q.z - P.z), ahead())) < .95, press = b => { if (indoors()) { if (b === 0 && near && near !== 'up' && (near !== 'bed' || facing(INDOORS.bedAt()) || Math.hypot(INDOORS.bedAt().x - P.x, INDOORS.bedAt().z - P.z) < .9)) interact(); return; } if (b === 0) near === 'stone' && !nearest(7) && Math.cos(yaw - Math.atan2(P.x - stone.x, P.z - stone.z)) > .4 ? interact() : atkDown('mouse'); if (b === 2) block(true); };
  view.addEventListener('mousedown', e => { if (!touch && state === 'play' && e.buttons & (e.buttons - 1)) press(e.button); });
  addEventListener('mouseup', e => { if (e.button === 2) block(false); if (e.button === 0) atkUp('mouse'); });
  addEventListener('pointercancel', () => { if (P.hold && P.hold.src === 'mouse') P.hold = null; });
  view.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') { if (!touch) { touch = true; setTouch(); } skipCine(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    if (touch) { touch = false; setTouch(); } if (skipCine() || state !== 'play') return; view.focus(); if (!document.pointerLockElement) lock(); press(e.button);
  });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && !e.buttons && P.want && !keys.KeyF) block(false); if (drag && drag.id === e.pointerId) drag = null; });
  addEventListener('pointermove', e => {
    if (state !== 'play') return; if (e.pointerType === 'touch') { if (drag && drag.id === e.pointerId) { turn(e.clientX - drag.x, e.clientY - drag.y, .006); drag.x = e.clientX; drag.y = e.clientY; } return; }
    if (document.pointerLockElement || e.buttons) turn(e.movementX, e.movementY, .0026); else if (e.target === view) turn(e.movementX, e.movementY, .004);
  });
  view.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  const st = $('stick'), nub = st.firstElementChild; let sid = null; const mv = e => { const b = st.getBoundingClientRect(); let x = (e.clientX - b.left - 62) / 48, y = (e.clientY - b.top - 62) / 48; const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; nub.style.transform = `translate(${stick.x * 37}px,${stick.y * 37}px)`; };
  st.onpointerdown = e => { sid = e.pointerId; st.setPointerCapture(sid); mv(e); }; st.onpointermove = e => { if (e.pointerId === sid) mv(e); }; st.onpointerup = st.onpointercancel = () => { sid = null; stick.x = stick.y = 0; nub.style.transform = ''; };
  const on = (id, f, up) => { $(id).onpointerdown = e => { e.preventDefault(); f(); }; if (up) $(id).onpointerup = $(id).onpointercancel = $(id).onpointerleave = up; };
  on('pA', () => atkDown('touch'), () => atkUp('touch')); on('pD', dodge); on('pJ', jump); on('pR', () => { P.padRun = 1; }, () => { P.padRun = 0; }); on('pG', () => block(true), () => block(false)); on('pL', lockOn); $('pM').onclick = pause; $('viewB').onclick = () => { if (state === 'play') setFP(!FPV.on); }; $('swB').onclick = sword; $('swH').onclick = () => { sword(); view.focus(); }; $('fpH').onclick = () => { setFP(!FPV.on); view.focus(); }; $('sitH').onclick = () => { sitOrStand(); view.focus(); }; on('pS', sitOrStand); $('prompt').onclick = interact;
  addEventListener('resize', size); CTRL.playing = () => state === 'play'; CTRL.onChange(() => { if (state !== 'title') drawArts(); });
  const quiet = () => { if (MUSIC) MUSIC.want(null); };
  const launch = (word, town, fresh) => { const was = built; if (going) return; const c = $('going'), go = goBar((c.textContent = word, c)); going = true; c.style.visibility = 'visible'; c.style.opacity = 1; go(.08).then(() => { enter(town ? 0 : S.isle, town); return go(.4); }).then(() => built !== was ? loaded().then(() => ready(v => go(.5 + .5 * v))) : go(1)).catch(e => console.warn(e)).then(() => { going = false; begin(fresh); c.style.opacity = 0; setTimeout(() => { if (!going) c.style.visibility = 'hidden'; }, 160); }); };
  TITLE.init({ crew: crewInfo, face: () => window.HERO_DATA && HERO_DATA.portrait || '', friends: () => launch(hasSave && !PALS.guest ? 'Back to your adventure with friends' : hasSave ? 'Joining your friends' : 'Starting your adventure with friends', !hasSave || PALS.guest || S.town, !hasSave), begin, sound: SOUND, hush: quiet, wake: () => { initAudio(); if (MUSIC) MUSIC.want('menu'); }, tick: () => tone(1900, .05, 'sine', .035), no: () => sfx.no(), ok: () => { tone(1320, .10, 'sine', .07); tone(1980, .22, 'sine', .05, 1980, .05); },
    sample: k => { if (MUSIC) MUSIC.want('menu'); if (k === 'voice') tell('tam', "Rest by the fire, you're fully healed."); else if (k !== 'music') sfx.hit(); },
    fresh: () => { if (going) return; S = newSave({ den: S.den, spots: S.spots }); TUTOR?.resetPractice(); townT = 0; SUPPLIES.reset(); hasSave = false; launch('Starting your adventure', true, true); } });
};
// Playing with friends, see net.js. A guest walks in the host's world: its caves and companions stand where they do there
const allFloors = () => { const at = S.isle; if ([0, 1, 2, 3].every(i => Number.isFinite(S.den[i]) && Array.isArray(S.spots[i]))) return; const back = WILDS.aside(); for (const i of [0, 1, 2, 3, at]) { S.isle = i; setFloor(i); } back(); if (hasSave) store(); }; // decides the floors nobody has been to yet, so that friends get the same ones
const worldNow = () => ({ den: S.den.slice(), spots: S.spots.slice(), found: S.found.slice() });
const together = () => PALS.guest || S.town || !hasSave ? travel(CITY.NAME, () => { enter(0, true); resume(); arrive(); }, PALS.guest ? 'Joining your friends in ' : undefined) : travel(ISLES[S.isle].name, () => { enter(S.isle, false); resume(); arrive(); });
const goTo = q => { const i = q.isle, x = q.x + 1.3, z = q.z + .9; travel(q.name, () => { if (S.isle !== i || indoors()) enter(i, false); if (q.cave) { S.found[i] = true; setCave(true); const p = CAVES.plan.at[0]; moveTo(p[0], CAVES.CAVE_Z + 2.4, Math.PI); } else { setCave(false); moveTo(x, z, Math.PI); if (joined()) S.town = Math.hypot(x, z) < 167; } collide(P, .35); P.y = height(P.x, P.z); see(); resume(); store(); }, 'Joining '); };
if (PALS) PALS.init({ grantCache, pack:tunePack, partyRest: receivePartyRest, P, T: T, MOVES, BOAR, angDiff, smooth, height, maxHp, hazard, clearHaz, cry, kill, struck, rouse, birth, bar, drop, poise: (e, n, q) => { addPoise(e, n); if (n > 900 && !e.boss) { const a = Math.atan2(e.x - q.x, e.z - q.z); e.kx = Math.sin(a) * 9; e.kz = Math.cos(a) * 9; } }, get S() { return S; }, get cave() { return cave; }, get room() { return indoors() ? INDOORS.id : ''; }, get awake() { return (state === 'play' || state === 'cut') && !going; }, get foes() { return foes; }, get scene() { return scene; }, get yaw() { return yaw; }, get tod() { return CITY ? CITY.time : 0; }, get fighting() { return !!target && target.hp > 0 && dist(target, P) < 11; }, get box() { return $('pB'); },
  clock: (v, far) => { if (CITY && Number.isFinite(v)) { const d = Math.abs(v - CITY.time); if (far || Math.min(d, 1 - d) > .01) CITY.setTime(v); } }, get live() { return live(); }, plan: () => { if (slot === CREW) { allFloors(); return worldNow(); } const back = WILDS.aside(); try { return asCrew(() => { allFloors(); return worldNow(); }); } finally { setFloor(S.isle); back(); } }, crew: toCrew, crewInfo, crewWipe, home: () => { store(); TITLE.back(); }, get folk() { return CITY ? CITY.folk : []; }, get streets() { return !!CITY && outside() && Math.hypot(P.x, P.z) < 235; }, world: worldNow, dress: w => { S.den = w.den.slice(); S.spots = w.spots.slice(); S.found = w.found ? w.found.slice() : [0, 1, 2, 3].map(i => S.open > i); },
  bench: on => { if (state === 'title') return; if (on) { party.forEach(c => drop(c.g)); party = []; } else settle(); }, left: (back, quiet) => { if (state === 'title') return; if (!quiet) say('You left the room.', 3); if (back) { state = 'pause'; $('panel').hidden = true; (going ? pauseFor(1500) : Promise.resolve()).then(() => travel(CITY.NAME, () => { enter(0, true); resume(); arrive(); })); } else if (state === 'pause' && !$('panel').hidden) pausePanel(); },
  body: () => { const c = makeFolk(HERO); return { g: c.g, b: c.b, mats: c.mats, model: c.model, base: c.base, tip: c.tip, pose: c.pose }; }, wear: (q, a, w) => { const k = a + '/' + w; if (k === q.dressed || !window.HERO_GEAR || !q.model) return; q.dressed = k; (q.wears = q.wears || HERO_GEAR(T, q.model)).wear('a' + a, 'w' + w); },
  cut: f => { foes = foes.filter(e => { if (!f(e)) return true; clearHaz(e); drop(e.g); if (e === boss) boss = null; if (e === target) { target = null; locked = false; } return false; }); }, guardian: hard => { if (boss) return boss; spawnBoss(hard, true); portal.visible = false; return boss; }, recall: () => { if (!boss && time - fellT > 3) { spawnBoss(true); portal.visible = false; } }, sinceBoss: () => time - fellT, phase: e => BOSSES.show(e), low: e => Math.max(1, BOSSES.low(e)),
  swing: e => { if (dist(e, P) < 12) sfx.swing(); }, dust: (x, z, n) => dust(x, z, n), note: (t, s) => { state === 'title' ? 0 : hud.warn(t, s); }, ding: () => { tone(1320, .10, 'sine', .07); tone(1980, .22, 'sine', .05, 1980, .05); }, panel: (h, b) => { state = 'pause'; showPanel(h, b); }, panelOpen: h => !$('panel').hidden && $('pH').textContent === h, together,
  canGo: q => S.open >= q.isle && q.isle >= 0 && !q.room && q.hp > 0 && !fightOn(), goTo, placeName: q => !ISLES[q.isle] ? '' : q.room ? 'indoors in the ' + CITY.NAME : (q.cave ? 'in the cave of ' : 'on ') + (q.isle === 0 && !q.cave && Math.hypot(q.x, q.z) < 171 ? 'the way in the ' + CITY.NAME : ISLES[q.isle].name) });
const LOAD = window.SKYLOAD; // loading.js: the loading bar. Each LOAD.step moves it by the work just done and lets it show
const start = async d => {
  try { ren = new T.WebGLRenderer({ canvas: view, antialias: !window.WebGL2RenderingContext, powerPreference: 'high-performance' }); } catch (e) { return fail('This browser has 3D graphics (WebGL) turned off. Turn on hardware acceleration, then reload.'); }
  T.ColorManagement.enabled = true; ren.outputEncoding = T.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ratio = Math.min(devicePixelRatio || 1, 1.75);
  if (window.ATMOS && ATMOS.patch) ATMOS.patch(T); // far shadows and cloud shadows in every lit material, see atmos.js
  else { // shadows fade out softly where their picture ends. radius < 1 says where that starts; this kind of shadow has no other use for it
    const k = 'shadowmap_pars_fragment', a = 'return shadow;', s = T.ShaderChunk[k]; T.ShaderChunk[k] = s.replace(a, 'if (shadowRadius < 1.) { vec2 far2 = abs(shadowCoord.xy - .5) * 2.; shadow = mix(shadow, 1., smoothstep(shadowRadius, .97, max(far2.x, far2.y))); } ' + a); }
  scene = new T.Scene(); scene.fog = new T.Fog(0xffffff, 26, 260); cam = new T.PerspectiveCamera(56, 1, .1, 14000); hemi = new T.HemisphereLight(0xffffff, 0x88aa77, .6); sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 130 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(hemi, sun, sun.target); if (window.SMOOTH) SMOOTH.init(ren, scene);
  sky = new T.Mesh(new T.SphereGeometry(600, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, s: { value: sunDir }, k: { value: 1 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}', fragmentShader: 'uniform vec3 a,b,s;uniform float k;varying vec3 p;void main(){vec3 n=normalize(p);float q=max(dot(n,s),0.);gl_FragColor=vec4(mix(b,a,smoothstep(-.05,.6,n.y))+mix(vec3(.55,.7,1.),vec3(1.,.82,.55),smoothstep(.2,.5,k))*(pow(q,500.)*5.*max(k,.35)+pow(q,60.)*.35*k+pow(q,7.)*.28*k),1.);\n#include <encodings_fragment>\n}' })); // Draw at the far plane, after opaque terrain and before transparent mist.
  // The sky does not write depth, so post-processing still sees open air.
  sky.renderOrder = 10; scene.add(sky);
  pMesh = new T.InstancedMesh(new T.TetrahedronGeometry(1), new T.MeshBasicMaterial(), PN); pMesh.frustumCulled = false; for (let i = 0; i < PN; i++) pMesh.setColorAt(i, new T.Color(0xffffff)); scene.add(pMesh);
  const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(78), 3)); tg.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(78), 3)); const ix = []; for (let i = 0; i < 12; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ix); trailM = new T.Mesh(tg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false, fog: false })); trailM.frustumCulled = false; scene.add(trailM);
  G('wring', () => new T.RingGeometry(.86, 1, 56)); { // a small painted room for metal to reflect
    const e = new T.Scene(), q = (c, x, y, z, s) => { const m = new T.Mesh(ball(), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(s[1]) })); m.position.set(x, y, z); m.scale.setScalar(s[0]); e.add(m); }; e.background = new T.Color(0x44525c); q(0xffffff, 6, 8, 4, [3.4, 6]); q(0xcfe8ff, -8, 5, -5, [3.5, 1.8]); q(0x3a3228, 0, -11, 0, [9, .6]); q(0xffd9a0, -5, 1, 8, [1.6, 2]);
    const pm = new T.PMREMGenerator(ren); envTex = pm.fromScene(e, .03).texture; pm.dispose(); }
  try { post = ren.capabilities.isWebGL2 && ren.extensions.get('EXT_color_buffer_float') ? makePost() : null; } catch (e) { post = null; }
  const near = V(), lampsNow = [], litUp = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }; let bulbs = null, bulbT = 0;
  const lamps = (n, eye) => { if (!bulbs || (bulbT = (bulbT + 1) % 60) === 0) { bulbs = []; scene.traverse(o => { if (o.isPointLight && o.distance > .5) bulbs.push(o); }); } lampsNow.length = 0; for (const o of bulbs) { if (o.intensity < .03 || !o.parent || !litUp(o)) continue; o.getWorldPosition(near); const d = near.distanceTo(eye); if (d < 60) lampsNow.push({ x: near.x, y: near.y, z: near.z, r: Math.min(o.distance * .62, 9), k: Math.min(o.intensity, 2.4), c: o.color, d }); } return lampsNow.sort((a, b) => a.d - b.d).slice(0, n); };
  if (AIR && post) AIR.init({ T, ren, scene, cam, sun, hemi, sunDir, P, get mobs(){ return foes; }, hunters, batchDistant, sky: sky.material.uniforms, skyM: sky.material, skyO: sky, time: () => time, small: touch, lamps,
    place: () => ({ isle: S ? S.isle : 0, room: indoors(), cave, town: S && joined() && !cave ? 1 - smooth((Math.hypot(P.x, P.z) - 150) / 50) : 0, night: S && joined() && CITY ? CITY.night : 0, glow: ISLES[S ? S.isle : 0].boss.glow }),
    fire: () => joined() ? null : ({ x: CAMP.x - 2, y: height(CAMP.x, CAMP.z), z: CAMP.z - 1 }), stone: () => stone && { x: stone.x, y: height(stone.x, stone.z), z: stone.z, lit: stone.lit },
    trail: () => P.mv && trail.length ? { a: trail[0][0], b: trail[0][1], art: P.key && P.key[0] !== 's', hue: EDGE && EDGE.look(P.key).hue, near: fp() } : null, changed: () => { if (vw) { size(); if (S && world && !cave && !indoors()) daylight(); if (motes) see(); } } });
  const kit = { scene, S_M, height, dirt: () => ISLES[S.isle].path, view: () => ({ x: P.x, z: P.z, lite }), thud: e => { dust(e.x, e.z, e.boss ? 40 : 9); if (e.boss) { shake = .7; sfx.heavy(); } }, raw: () => rdt, calm, glass: (e, D) => { const n = e === hero ? 1 : clamp(1.2 - dist(e, P) / 22, 0, 1), v = V().set(e.x, (e.y ?? height(e.x, e.z)) + (e.tall || 2) * .5, e.z); if (n > .05 && !(D && D.boom)) { noise(.16, 5200, .3 * n, .8); noise(.5, 7600, .12 * n, 2); for (let i = 0; i < 9; i++) tone(rand(5200, 1900), rand(.3, .12), 'sine', .045 * n, undefined, i * .055 + rand(.04)); } // mobs burst without a glass sound (Jm: "take out the shatter sound"): the thud of the last hit is enough
    if (!D || !D.boom) return; const w = e.wound ? e.wound.p : v, r = D.size; // a mob bursts: a white flash where you hit it, splinters, a ring on the ground
    if (airy()) { AIR.shards(v.x, v.y, v.z, 46, 0x9fe8ff, 8.5 * r, .085); AIR.emit(1, w.x, w.y, w.z, 0, 0, 0, .09, .30 * r, .75 * r, 0xdff6ff, .9); AIR.emit(1, v.x, v.y, v.z, 0, 0, 0, .26, .7 * r, 1.9 * r, 0x2f9fff, .22); for (let i = 0; i < 34; i++) { const a = rand(6.283), s = rand(11, 3) * r, u = rand(.9, -.35), o = rand(.05, .01) * s; AIR.emit(0, w.x + Math.cos(a) * o, w.y + u * o, w.z + Math.sin(a) * o, Math.cos(a) * s, u * s + 1, Math.sin(a) * s, rand(.42, .16), rand(.030, .012), .003, i % 3 ? 0x8fe4ff : 0xffffff, 4.4, 5, 2.2); } AIR.ring(e.x, e.y, e.z, 3.1 * r, 0x7fd8ff, 1.5, .42); AIR.rise(e.x, e.y + .3, e.z, 16, 0x9fe8ff, .7 * r, 1.7); } else burst(v.x, v.y, v.z, 30, 0x8fe0ff, 8, .15, 4);
    if (!e.mine) return; shake = Math.max(shake, .42); if (window.FPV && fp()) FPV.punch(-.7, rand(.5, -.5)); if (!calm && !foes.some(o => o !== e && o.hp > 0 && o.aggro && dist(o, P) < 10)) slowT = .34; }, // slow motion only when the last one near you falls
    impact: (e, k) => { const n = clamp(1.15 - dist(e, P) / 16, 0, 1); shake = Math.max(shake, k * n); if (n > .1) k > .3 ? sfx.heavy() : noise(.25, 500, .3 * n); } }; if (FX) FX.init(kit); if (EDGE) EDGE.init({ T, scene, P, height, cam: () => cam, air: (f, ...a) => { if (airy()) AIR[f](...a); } }); if (BOAR) BOAR.init(kit);
  if (window.SURF) { SURF.init(T); await SURF.load(ren); }
  if (window.FLORA && FLORA.load) await FLORA.load(ren, T, { small: touch });
  await LOAD.step(0.03);
  if (CITY) CITY.init({ T, side: (x, z) => { const e = cam.matrixWorld.elements, d = Math.hypot(x - cam.position.x, z - cam.position.z) || 1; return ((x - cam.position.x) * e[0] + (z - cam.position.z) * e[2]) / d; }, makeFolk: (o, light) => { sculpt.light = light; try { return makeFolk(o); } finally { sculpt.light = false; } }, fov: () => cam.fov, camD: (x, y, z) => Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z), land: (x, z) => height(x, z), road: z => F.x + roadX(z), inland: (x, z) => inland(x, z), plants: townPlants, far: townFar, bell, envMap: () => envTex, env: () => ({ sky: sky.material.uniforms, fog: scene.fog, sun, hemi, dir: (d, k) => { sunDir.set(d.x, d.y, d.z).normalize(); sky.material.uniforms.k.value = k; } }) });
  await LOAD.step(0.08);
  if (CITY && window.INDOORS) INDOORS.init({ T, scene, P, CITY, CAST: CITY.CAST, look: CITY.look, tex: CITY.tex, envMap: () => envTex, state: () => state, look2: () => fp() ? ahead() : P.face, env: () => ({ sun, hemi, fog: scene.fog }), sunDir, view: () => ({ ren, cam, sky, scene, town: townWorld, lite }), camD: (x, y, z) => Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z), gearFile: k => window.HERO_GEAR_DATA && HERO_GEAR_DATA[k] ? Promise.resolve() : HERO_GEAR.file(k),
    makeFolk: o => { sculpt.light = true; try { return makeFolk(o); } finally { sculpt.light = false; } }, spark: (x, y, z) => airy() ? AIR.strike(x, y, z, P.y) : burst(x, y, z, 26, 0xffc060, 3.2, .025, 1.6),
    sound: (k, v) => { if (k === 'clink') { tone(1750, .16, 'sine', .035 * v, 1700); noise(.05, 900, .10 * v); } else if (k === 'clang') { tone(1250, .5, 'triangle', .10 * v, 1190); tone(2630, .7, 'sine', .05 * v, 2600); noise(.05, 3400, .16 * v); } else { noise(.16, 420, .22 * v); tone(190, .2, 'triangle', .07 * v, 130, .05); if (id0() && v < .4) tone(2100, .5, 'sine', .03, 2080, .1); } } });
  await LOAD.step(0.1);
  if (window.SOULS) SOULS.init({ label: KL, get S() { return S; }, save: () => store(), voice: c => folkVoice(c), sheathe: () => { if (window.FPV) FPV.sheathe(true); }, shout: (v, t, c) => VX.aside && VX.aside(v, t, { ch: c, v: .8 }),
    look: () => ({ hp: P.hp / maxHp(), open: S.open, tier: CITY ? CITY.gearOf(S).ai : 0, night: !!(CITY && inTown() && CITY.night > .5) }) });
  if (window.MARKERS) MARKERS.init({ T, scene });
  WATCH.init({ struck, shake: addPoise, mates: () => online() ? PALS.list : [], me: () => PALS.id, note: (t, s) => hud.warn(t, s), P, CITY, root: $('hud'), get S() { return S; }, state: () => state, time: () => time, inTown: () => CITY && inTown(), near: () => outside() && Math.hypot(P.x, P.z) < 235, sheathed: () => !window.FPV || FPV.away, yaw: () => yaw, height, bar, collide, hazard, clear: e => clearHaz(e), swing: (k, p) => swingAct(k, p, 1), flash: (c, dt) => flashTick(c, dt), sfx, banner: (...a) => banner(...a),
    drop: c => { if (target === c) { target = null; locked = false; } }, broke: c => { burst(c.x, c.y + 1.4, c.z, 22, 0xffa814, 7, .13, 4); sfx.parry(); number(c.x, c.y + 2, c.z, 'One bar left'); }, faint: c => { burst(c.x, c.y + 1, c.z, 16, 0xcfe6f8, 6, .13, 4); if (FX) FX.faint(c); }, revive: c => { if (FX) FX.revive(c); }, quiet: c => { if (window.CHATTER) CHATTER.stop(c); }, says: (c, t, s) => { if (window.CHATTER) CHATTER.says(c, t, s); }, voice: (c, t) => { if (VX.aside) VX.aside(folkVoice(c), t, { ch: c, v: clamp(1.25 - dist(c, P) / 40, .35, 1) }); },
    alarm: () => { sfx.heavy(); bell(.8, 2); }, menace: s => { if (window.SOULS) SOULS.menace = Math.max(SOULS.menace, s); }, armed: c => window.SOULS && c.npc && SOULS.PEOPLE[c.npc.id] ? SOULS.spoken(SOULS.PEOPLE[c.npc.id].say.armed) : '', cower: window.SOULS ? SOULS.COWER : null, ward: c => { number(c.x, c.y + 2.1, c.z, 'Protected'); tone(520, .12, 'square', .07, 300); } });
  if (window.HITS) HITS.init({ T, scene, cam: () => cam, P, calm, collide, yaw: () => yaw, fp, on: () => state === 'play', dead: () => state === 'dead' || state === 'title', dust: (x, z) => dust(x, z, 2),
    jar: (s, k) => { stop = Math.max(stop, s); shake = Math.max(shake, k); }, word: w => number(P.x + Math.sin(P.face) * (fp() ? 2 : 0), P.y + (fp() ? 1.75 : 2.5), P.z + Math.cos(P.face) * (fp() ? 2 : 0), w, 'big'),
    spark: (x, y, z, k) => { burst(x, y, z, k === 'light' ? 9 : 18, 0xfff0d0, k === 'light' ? 6 : 9, fp() ? .045 : .1, 2); if (k !== 'light') burst(x, y, z, 10, 0xff5a3a, 6, fp() ? .06 : .14, 3); },
    thump: n => { noise([.10, .18, .26][n], [900, 520, 420][n], [.4, .65, .8][n]); tone([150, 120, 100][n], [.14, .24, .34][n], 'sine', [.3, .45, .55][n], [60, 38, 30][n]); if (n > 1) tone(2350, .9, 'sine', .035, 2300, .05); if (touch && navigator.vibrate) try { navigator.vibrate([25, 60, 130][n]); } catch (e) {} },
    act: w => w === 'slash' ? (state === 'play' && !noFight() && !teach('fight') && slash()) : w === 'dodge' ? dodge() : w === 'guard' ? guardOn(true) : art(w) });
  await LOAD.step(0.12);
  hero = makeFolk(HERO); scene.add(hero.g); if (window.FPV) FPV.init({ T, height, hero: () => hero, cam: () => cam, can: () => state !== 'title' && state !== 'dead' && !cine && !talking, back: () => { look.x = look.y = look.z = undefined; } });
  await LOAD.step(0.15);
  WILDS.init({ spanGround,spanCeiling:(p,y)=>{if(cave)DUNGEON.blockCeiling(activePit,p,y,CAVES.CAVE_Z)},onStone:p=>{if(cave&&activePit)footing=DUNGEON.surface(activePit,p.x,p.z-CAVES.CAVE_Z,p.y)}, T, townGreen: () => townGreen, G, M, W_M, S_M, TX, detail, leafTex, windU, F, CAMP, MOUTH, ROAD, ISLES, P, scene, sun, hemi, sunDir, cam, sky: sky.material.uniforms, skyM: sky.material, noise: vnoise, raw: rawHeight, height, edge, inland, pathD, roadD, roadX, city: (x, z) => CITY.height(x, z), joined, burst: (...a) => burst(...a), banner: (...a) => banner(...a), tone, noiseS: noise, store, woodM: W_M(0x8a6248, 'bark', .7),
    get S() { return S; }, get R() { return R; }, get cave() { return cave || indoors(); }, get lite() { return lite; }, way: () => wayAt(S.isle), px: () => vh * ratio, audio: () => ({ ac: AC, fx: bus.fx }), calm: () => state === 'play' && !near && banT <= 0,
    hopped: () => { P.sit = null; noise(.14, 700, .12); hero.pose && dust(P.x, P.z, 3); }, landed: (hard, dropHeight, waterDepth) => {
      if (!waterDepth) {
        if (P.y - height(P.x, P.z) < .1) dust(P.x, P.z, hard ? 14 : 5);
        sfx.step();
      }
      if (hard) { shake = Math.max(shake, .12); if (!waterDepth) noise(.16, 300, .3); }
      if (!(state === 'play' || live()) || P.hp <= 0 || cine || going) return;
      const damage = Math.round(maxHp() * .085 * Math.max(0, dropHeight - 3 - waterDepth * 3));
      if (!damage) return;
      P.hp = Math.max(0, P.hp - damage);
      $('hurt').style.opacity = .65;
      shake = Math.max(shake, .28);
      sfx.hurt();
      number(P.x, P.y + 2, P.z, damage, 'bad');
      if (!P.hp) {
        if (duel) { P.hp = 1; endDuel(false); }
        else die();
      }
    },
    chest: (i, got) => { if (!CHESTS) return null; const m = CHESTS.make(i), g = m.g.clone(true), a = [], b = [], own = new Map(), of = o => b[a.indexOf(o)]; m.g.traverse(o => a.push(o)); g.traverse(o => b.push(o)); // the model is shared with the boss chamber's chest, which may be hidden or half open right now: this copy always starts out whole, with its own light
      a.forEach((o, k) => { b[k].visible = !m.ghosts.includes(o); }); [m.aura, m.pool, m.halo, ...m.rays.children].forEach(o => { if (!own.has(o.material)) own.set(o.material, o.material.clone()); of(o).material = own.get(o.material); });
      const c = { g, lid: of(m.lid), pool: of(m.pool), halo: of(m.halo), rays: of(m.rays), aura: of(m.aura) }; CHESTS.pose(c, { shine: got ? 0 : 1 }); return c; }, won: (x, y, z) => { sfx.coin(); sfx.level(); noise(.4, 500, .2); burst(x, y + 1, z, 46, 0xffd873, 6, .1, 4); P.cheer = 1.6; gain(Math.round(EXP.foe * SCALE[S.isle] * 2), 0); drawArts(); } });
  if (window.VISTA) VISTA.init({ T, ren, scene, cam, sun, hemi, sunDir, sky: sky.material.uniforms, isles: ISLES, height, noise: vnoise, time: () => time, small: touch });
  if (AIR && AIR.able) AIR.apply();
  CAVES.init({ T, G, add, group, cyl, cone, crag, noise: vnoise, stone: (c, sc, o) => W_M(c, 'rock', sc, o) });
  if (CHESTS) CHESTS.init({ takeChestLoot,traitName:i=>TRAITS[i].name,tier:()=>record?.rewardTier||0, earned: () => drawArts(), T, scene, cam, P, ARENA, tone, noise, sfx, burst, play, interact, resume, store, get S() { return S; }, cave: () => cave, boss: () => boss, state: () => state, boss1: i => ISLES[i].boss.name, lvl1: i => ISLES[i].boss.lvl + BOSSES.HARD.lvl, WEAPONS: CITY ? CITY.WEAPONS : [], ARMOR: CITY ? CITY.ARMOR : [], gear: () => CITY.gearOf(S), use: useItem, again: () => rematch(), hold: () => { state = 'pause'; guardOn(false); unlock(); for (const k in keys) keys[k] = false; },
    stand: (x, z, a) => { const b = a - .55; P.x = x + Math.sin(b) * 1.75; P.z = z + Math.cos(b) * 1.75; P.face = b + Math.PI; P.pf = undefined; standing().forEach((c, k) => { const q = b - .75 - k * .55; place(c, x + Math.sin(q) * 2.5, z + Math.cos(q) * 2.5, q + Math.PI); }); } });
  await LOAD.step(0.2);
  WAY.init({ T, G, stone: c => W_M(c, 'rock', .55) });
  MAPS.init({ get radius() { return R; }, save: store, get stone() { return stone; }, CITY, CAVES, ISLES, CAMP, ARENA, MOUTH, F, P, inTown, joined, found, sealed, edge, roadX, ROAD, get cave() { return cave; }, get stones() { return stones; }, standing: () => online() ? [...standing(), ...PALS.ghosts()] : standing(), small: () => touch || lite, get S() { return S; }, get foes() { return [...foes, ...WATCH.foes(), ...WATCH.theirs()]; }, get npcs() { return npcs; }, get world() { return world; }, photo: mapPhoto, open: openMap, close: grab => { document.body.classList.remove('mapOn'); resume(grab); } });
  HOTBAR.init({ TREES, TRAITS, TRAIT_RANKS, canGrow, grow, now: () => ({ hp: maxHp(), atk: atk(), en: maxEn(), def: guarded(gear().def), crit: critical(), rest: enRate() }), ARTS, ICONS, RANKS, label: KL, points, canLearn, power, cdOf, linkHeal, learn, get S() { return S; }, changed: () => { sfx.coin(); store(); drawArts(); }, refresh: () => MENU.refresh(), no: () => sfx.no(), demo: i => { const k = i === 4 ? 'link' : 'art' + i; MENU.demo(k, MOVES[k].dur); } });
  SHOP.init({ close: grab => resume(grab), no: () => sfx.no() });
  MENU.init({ inventoryLesson: inventoryLessonPrompt, part: id => leave(id), T, ren, scene, cam, hero, makeFolk, drop, ROSTER, ISLES, ARTS, RANKS, PARTY_MAX, points, need, get S() { return S; }, WEAPONS: CITY ? CITY.WEAPONS : [{ name: 'Worn Sword', atk: 0 }], ARMOR: CITY ? CITY.ARMOR : [{ name: 'Traveler\'s Clothes', def: 0, hp: 0, en: 0 }], gear: () => CITY ? CITY.gearOf(S) : { w: [0], a: [0], wi: 0, ai: 0, q: {} }, party: () => party,
    face: id => portrait(id === 'hero' ? HERO : byId(id)), stats: () => ({ hp: P.hp, maxHp: maxHp(), en: P.en, maxEn: maxEn(), enRate: (g = 0) => enRate() / (1 + gear().en) * (1 + g), link: P.link, crit: critical(), prot: guarded, up, atk: atk(), atkLvl: 12 + 3 * (S.lvl - 1) }), use: useItem, sell: sellItem, open: openMenu, close: grab => resume(grab), map: () => { resume(false); openMap(); } });
  await LOAD.step(.22); load(d); size(); enter(S.isle, S.town); await LOAD.step(.42); bindInput(); requestAnimationFrame(frame); loaded().then(() => LOAD.step(.5)).then(() => ready(v => LOAD.step(.5 + .5 * v))).then(() => { TITLE.ready({ save: hasSave, lvl: S.lvl, xp: S.xp / need() }); });
  if (location.hash === '#debug') window.dbg = { get online() { return online(); }, get target() { return target; }, spawnBoss, goTo, together, tick, frame, damage, get stop() { return stop; }, goRoom, goStreet, sleepTill, travel, sun, hemi, frameNow: () => present(), T, sculpt, S_M, ball, rbox, ISLES, scene, cam, hero, ROSTER, CITY, MENU, openMenu, dress, makeFolk, makeFoe, makeBoss, P, MOVES, dialog, startDuel, endDuel, join, leave, get party() { return party; }, get npcs() { return npcs; }, get duel() { return duel; }, height, get cine() { return cine; }, get info() { return present.info; }, present, step: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) tick(dt); }, render: () => render(1 / 60), get S() { return S; }, get foes() { return foes; }, get boss() { return boss; }, get state() { return state; }, get hazards() { return hazards; }, get near() { return near; }, slash, atkDown, atkUp, jump, art, block, hurt, hazard, addPoise, gain, learn, points, skillTree, shop, tamGoods, townAct, townTalk, SHOP, hud, dodge, guardOn, enter, interact, resume, ren, setYaw: (y, p) => { yaw = y; pitch = p; }, keys, goIn, goOut, SUPPLIES, useSlot, maxHp, CAVES, CAMP, ARENA, MOUTH, F, edge, pathD, collide, see, get cave() { return cave; }, get chunks() { return chunks; }, get solids() { return solids; }, get stones() { return stones; }, get stone() { return stone; }, warp, setState: v => { state = v; }, look };
};
if (!T) fail('The 3D library did not load. Check your connection, then reload.');
else { const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save: hasSave ? S : null })); if (hot && hot.ready) hot.ready(d => start(d || {})); else start((hot && hot.data) || {}); }
}
