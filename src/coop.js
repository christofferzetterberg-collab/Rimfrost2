// Co-op (PC), ported from Rimfrost 1. One player hosts and gets a short code; friends join with it.
// Connections go directly between the browsers (WebRTC via PeerJS, vendored in lib/peerjs.min.js).
// The host runs every monster; guests send their attacks to the host; the host sends monster states 10 times a second.
// XP is split between everyone nearby, loot is personal, monsters pick targets by threat, and you can heal and buff each other.
import * as THREE from "three";
import {P, S, mobs, PXU} from "./state.js";
import {RACES, CLASSES, SCHOOL_COLOR} from "./rimdata.js";
import {makeHero, makeBearForm, makeWolfForm, makeLeopardForm, makeWolf, makeImp, makeVoidwalker} from "./models.js";
import {height, los} from "./world.js";
import * as G from "./engine.js";
import {regionOf} from "./dungeon.js";
import {makeGear, rollQuality} from "./items.js";

export const COOP = {peer: null, conns: [], role: null, code: null, status: "", remotes: {}, gbots: [], sendT: 0, mobT: 0, busy: false};
const PEER_PREFIX = "rimfrost2-coop-v1-";
let H = {};                                    // hooks from main.js
export function initCoop(hooks){ H = hooks; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const inCryptX = x => x > 500;
const reg = x => regionOf(x);

// ---------------------------------------------------------------- connecting
function loadLib(){ return new Promise((ok, no) => { if(window.Peer) return ok(); const s = document.createElement("script"); s.src = "./lib/peerjs.min.js"; s.onload = ok; s.onerror = () => no(new Error("The co-op library could not be loaded")); document.head.appendChild(s); }); }
function newCode(){ const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let c = ""; for(let i = 0; i < 5; i++) c += A[Math.floor(Math.random() * A.length)]; return c; }
const refresh = () => H.refresh && H.refresh();
export const on = () => COOP.conns.length > 0;
function fail(e){ const t = e && e.type;
  COOP.status = t === "peer-unavailable" ? "No game was found with that code." : t === "network" || t === "server-error" || t === "socket-error" || t === "socket-closed" ? "Could not reach the co-op service. Check your internet connection."
    : t === "browser-incompatible" ? "This browser does not support co-op." : t === "blocked" ? "The game was found, but your computers could not connect directly. A firewall or the network (for example a work computer or work network) is probably blocking it."
    : "Something went wrong: " + (t || (e && e.message) || e);
  COOP.busy = false; refresh(); }
export async function host(){
  if(COOP.busy) return; COOP.busy = true; leave(true); COOP.status = "Starting…"; refresh();
  try{ await loadLib(); }catch(e){ return fail(e); }
  const open = n => { COOP.code = newCode(); const peer = new window.Peer(PEER_PREFIX + COOP.code, window.COOP_SERVER || {debug: 0}); COOP.peer = peer; COOP.role = "host";
    peer.on("open", () => { COOP.busy = false; COOP.status = "Waiting for friends to join…"; refresh(); });
    peer.on("connection", c => attach(c));
    peer.on("disconnected", () => { try{ peer.reconnect(); }catch(e){} });
    peer.on("error", e => { if(e.type === "unavailable-id" && n < 4){ peer.destroy(); open(n + 1); } else fail(e); }); };
  open(0);
}
export async function join(code){
  code = (code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, ""); if(code.length !== 5){ COOP.status = "The code has 5 letters or digits."; return refresh(); }
  if(COOP.busy) return; COOP.busy = true; leave(true); COOP.status = "Connecting…"; refresh();
  try{ await loadLib(); }catch(e){ return fail(e); }
  const peer = new window.Peer(undefined, window.COOP_SERVER || {debug: 0}); COOP.peer = peer; COOP.role = "guest"; COOP.code = code;
  peer.on("open", () => { const c = peer.connect(PEER_PREFIX + code, {reliable: true}); attach(c);
    setTimeout(() => { if(COOP.role === "guest" && !on() && COOP.busy) fail({type: "blocked"}); }, 15000); });
  peer.on("error", e => fail(e));
}
function attach(c){
  c.on("open", () => { if(COOP.role === "guest" && inCryptX(P.x)) H.leaveCrypt(); COOP.conns.push(c); COOP.busy = false; COOP.status = "Connected"; sendState(); refresh(); });
  c.on("data", d => data(c, d));
  c.on("close", () => drop(c));
  c.on("error", () => drop(c));
}
function drop(c){
  const i = COOP.conns.indexOf(c); if(i < 0) return; COOP.conns.splice(i, 1);
  for(const [id, r] of Object.entries(COOP.remotes)) if(r.via === c.peer){ H.log(`${r.name} left the game.`, "#93a4ad"); removeRemote(id); if(COOP.role === "host") broadcast({t: "bye", id}); }
  if(COOP.role === "guest"){ COOP.status = "The host closed the game."; for(const id in COOP.remotes) removeRemote(id); COOP.gbots = []; if(H.guestBots) H.guestBots([]); if(inCryptX(P.x)) H.leaveCrypt(); }
  else if(!on()) COOP.status = "Waiting for friends to join…";
  refresh();
}
export function leave(silent){
  for(const c of COOP.conns){ try{ c.close(); }catch(e){} }
  if(COOP.peer){ try{ COOP.peer.destroy(); }catch(e){} }
  for(const id in COOP.remotes) removeRemote(id);
  COOP.peer = null; COOP.conns = []; COOP.role = null; COOP.code = null;
  for(const m of mobs) m.threat = null; COOP.gbots = []; if(H.guestBots) H.guestBots([]);
  if(!silent){ COOP.status = "You left co-op."; refresh(); }
}
addEventListener("beforeunload", () => { if(on()) leave(true); });
// dev tools in co-op: only the host can use them on friends (to: a friend's id, or "all")
export function devSend(to, a, v){ if(COOP.role !== "host") return; const msg = {t: "dev", to, a, v}; if(to === "all") broadcast(msg); else sendTo(to, msg); }
function broadcast(msg, except){ for(const c of COOP.conns) if(c !== except && c.open){ try{ c.send(msg); }catch(e){} } }
function sendTo(id, msg){ const r = COOP.remotes[id]; const c = r && COOP.conns.find(c => c.peer === r.via); if(c && c.open){ try{ c.send(msg); }catch(e){} } }
function data(c, d){
  if(!d || typeof d !== "object") return;
  if(COOP.role === "host" && (d.t === "st" || d.t === "bye" || d.t === "chat" || d.t === "vfx" || d.t === "explore" || d.t === "roll" || d.t === "rollr")) broadcast(d, c);          // the host relays to the other guests
  if(d.t === "chat"){ if(d.id !== myId() && H.chat) H.chat(d.name, d.cls, d.text); return; }
  if(d.t === "vfx"){ if(d.id !== myId()) showVfx(d); return; }
  if(d.t === "roll"){ if(d.ids.includes(myId())) H.rollShow(d); return; }
  if(d.t === "rollc"){ if(COOP.role === "host") rollAnswer(d.rid, d.id, d.ch); return; }
  if(d.t === "rollr"){ rollResult(d); return; }
  if(d.t === "explore"){ const r = COOP.remotes[d.id]; if(d.id !== myId() && r && sameRegion(r, P) && Math.hypot(r.x - P.x, r.z - P.z) < 65 && !P.dead && H.explored) H.explored(d.place, d.name); return; }
  if(d.t === "bye"){ const r = COOP.remotes[d.id]; if(r){ H.log(`${r.name} left the game.`, "#93a4ad"); removeRemote(d.id); } return; }
  if(d.t === "op"){ if(COOP.role === "host") hostOp(d); return; }
  if(d.t === "phit"){ if(d.to === myId()) G.petDamage(d.dmg, mobByNid(d.nid)); else if(COOP.role === "host") sendTo(d.to, d); return; }
  if(d.t === "hit"){ if(d.to === myId()) G.playerDamage(d.dmg, mobByNid(d.nid), d.kind); else if(COOP.role === "host") sendTo(d.to, d); return; }
  if(d.t === "loot"){ if(COOP.role === "guest"){ const m = mobByNid(d.nid); if(m){ m.loot = d.loot; m.lootIds = d.ids; H.lootChanged(m); } } return; }
  if(d.t === "take"){ if(COOP.role === "host"){ const m = mobByNid(d.nid); if(m) hostTake(m, d.what, d.id); } return; }
  if(d.t === "give"){ if(d.to === myId()) G.receiveLoot(d.give, d.from); else if(COOP.role === "host") sendTo(d.to, d); return; }
  if(d.t === "kill"){ if(d.to && d.to.includes(myId())){ const m = mobByNid(d.nid); if(m) G.killRewards(m, d.n); } return; }
  if(d.t === "mobs"){ if(COOP.role === "guest") applyMobs(d.m); return; }
  if(d.t === "fx"){ if(d.to === myId()) receiveFx(d); else if(COOP.role === "host") sendTo(d.to, d); return; }
  if(d.t === "trade"){ tradeData(d); return; }
  if(d.t === "bfx"){ if(COOP.role === "host" && H.botFx) H.botFx(d.to, d.fx, d.from, d.label); return; }
  if(d.t === "hth"){ if(COOP.role === "host") addHealThreat(d.from, d.amt, d.to); return; }
  if(d.t === "bots"){ if(COOP.role === "guest"){ COOP.gbots = d.b; if(H.guestBots) H.guestBots(d.b); } return; }
  if(d.t === "dev"){ if(COOP.role === "guest" && (d.to === myId() || d.to === "all") && H.devApply) H.devApply(d.a, d.v); return; }   // the host's dev tools, used on you
  if(d.t !== "st" || !d.id || (COOP.peer && d.id === COOP.peer.id)) return;
  let r = COOP.remotes[d.id];
  if(!r){ r = COOP.remotes[d.id] = {id: d.id, x: d.x, z: d.z, rot: d.rot, r: 0.4, walk: 0}; H.log(`${d.name} joined the game.`, "#7be08a"); refresh(); }
  const wasReg = reg(r.x);
  Object.assign(r, d, {x: r.x, z: r.z, rot: r.rot, tx: d.x, tz: d.z, trot: d.rot, seen: performance.now(), via: c.peer});
  if(d.jy > 0 && !(r.jyL > 0)){ r.jyL = d.jy; r.jvL = Math.sqrt(Math.max(0, 5.6 * 5.6 - 32 * d.jy)); }      // a friend jumps: played here at full frame rate
  if(Math.hypot(r.tx - r.x, r.tz - r.z) > 20){ r.x = r.tx; r.z = r.tz; }                   // teleports and dungeon entries snap
  if(COOP.role === "host" && reg(r.tx) > 0 && reg(r.tx) !== wasReg) H.someoneEnters(reg(r.tx));
  syncPet(r);
}
export const corpse = r => corpseOf(r);
export const myId = () => (COOP.peer && COOP.peer.id) || "me";
// spells and arrows: what you cast is drawn for your friends too (only the picture – damage goes through the host as before)
export function sendVfx(v){ if(!on() || !S.cur) return; broadcast({t: "vfx", id: myId(), ...v}); }
function showVfx(d){ const r = COOP.remotes[d.id] || (d.ox != null && {x: d.ox, z: d.oz}); if(!r || !sameRegion(r, P)) return;
  if(d.k === "p"){ const t = d.n != null ? mobs[d.n] : null, o = d.ox != null ? {x: d.ox, z: d.oz} : r; if(t && !t.dead) G.vfxProj(o.x, o.z, t, d.c, d.s, d.a); }
  else if(d.k === "r") G.vfxRing(d.x, d.z, d.r, d.c);
  else if(d.k === "z") G.vfxZone(d.x, d.z, d.r, d.d, d.c); }
export const shareExplore = place => { if(on() && S.cur) broadcast({t: "explore", id: myId(), name: S.cur.name, place}); };
// co-op chat: a short message to everyone in the game
export function chat(text){ text = String(text || "").trim().slice(0, 200); if(!text || !on()) return false; broadcast({t: "chat", id: myId(), name: S.cur.name, cls: S.cur.cls, text}); if(H.chat) H.chat(S.cur.name, S.cur.cls, text); return true; }

// ---------------------------------------------------------------- my state → friends, 12 times a second
function lookKey(){ const eq = S.cur.eq || {}, o = {}; for(const k of ["head", "shoulder", "chest", "hands", "legs", "feet", "weapon", "offhand"]) if(eq[k]) o[k] = {arm: eq[k].arm, wt: eq[k].wt, q: eq[k].q}; return o; }
// your buffs, heals over time and shield, for friends' target frames: [kind, key, seconds left (, amount)]
function myAuras(){ const L = [];
  for(const [k, v] of Object.entries(P.buffs)) if(typeof v === "number" && v > 0 && L.length < 16) L.push(["b", k, Math.ceil(v)]);
  for(const h of P.hots) L.push(["h", h.key.split("_")[0], Math.ceil(h.left)]);
  if(P.shield > 0) L.push(["s", "shield", Math.ceil(P.shieldT), Math.round(P.shield)]); return L; }
function state(){
  const pet = G.getPet();
  return {t: "st", id: COOP.peer.id, name: S.cur.name, race: S.cur.race, cls: S.cur.cls, lvl: S.cur.level, x: +P.x.toFixed(2), z: +P.z.toFixed(2), rot: +P.rot.toFixed(2), mv: !!P.moving,
    hp: Math.round(P.hp), mhp: P.maxHp, form: P.form || null, dead: !!P.dead, gh: !!P.ghost, meld: !!P.buffs.meld, st: !!P.buffs.stealth, mt: P.flying ? (P.flying.ship ? "ship" : "drake") : P.mount || null, fy: P.flying ? +P.fy.toFixed(2) : null, rt: G.resType(), rv: Math.round(P[G.resType()] || 0), rm: G.maxRes(G.resType()), sit: !!P.sitting, au: myAuras(), cx: P.ghost && P.corpse ? +P.corpse.x.toFixed(2) : null, cz: P.ghost && P.corpse ? +P.corpse.z.toFixed(2) : null, jy: P.jumpY > 0 ? +P.jumpY.toFixed(2) : 0, tk: H.tankMult && H.tankMult() > 1 ? 1 : 0, atk: +(P.attackAnim || 0).toFixed(2), ak: P.attackKind || null, pose: P.pose || null, eq: lookKey(),
    ch: G.myChannel(), pet: pet && !P.flying ? {k: pet.kind, x: +pet.x.toFixed(2), z: +pet.z.toFixed(2), rot: +pet.rot.toFixed(2), hp: Math.round(pet.hp), mhp: pet.maxHp, dead: !!pet.dead, mv: !!pet.moving, atk: +(pet.attackAnim || 0).toFixed(2), res: Math.round(pet.res || 0)} : null};
}
function sendState(){ if(!on() || !COOP.peer || !S.cur) return; broadcast(state()); }
export function update(dt){
  if(!on()) return;
  COOP.sendT -= dt; if(COOP.sendT <= 0){ COOP.sendT = 1 / 12; sendState(); }
  if(COOP.role === "host"){ COOP.mobT -= dt; if(COOP.mobT <= 0){ COOP.mobT = 0.1; hostMobs(); hostBots(); } }
  const now = performance.now();
  for(const [id, r] of Object.entries(COOP.remotes)){
    if(now - r.seen > 8000){ H.log(`${r.name} lost connection.`, "#93a4ad"); removeRemote(id); continue; }
    const k = Math.min(1, dt * 12); r.x += (r.tx - r.x) * k; r.z += (r.tz - r.z) * k; let dr = r.trot - r.rot; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); r.rot += dr * k;
    r.walk = r.mv ? r.walk + dt * 9 : r.walk * 0.85;
    if(r.jyL > 0){ r.jyL += r.jvL * dt; r.jvL -= 16 * dt; if(r.jyL <= 0) r.jyL = 0; }
    const po = r.petObj; if(po){ po.x += (po.tx - po.x) * k; po.z += (po.tz - po.z) * k; po.walk = po.mv ? (po.walk || 0) + dt * 10 : (po.walk || 0) * 0.85; }
  }
}

// ---------------------------------------------------------------- friends in the world: their characters and pets
export const sameRegion = (a, b) => reg(a.x) === reg(b.x);
export const visible = () => Object.values(COOP.remotes).filter(r => sameRegion(r, P));
export const anyRemoteIn = g => Object.values(COOP.remotes).some(r => reg(r.x) === g);
function looks(r){ return [r.race, r.cls, r.form, JSON.stringify(r.eq || {})].join("|"); }
function removeRemote(id){ const r = COOP.remotes[id]; if(!r) return; if(r.mesh) H.scene.remove(r.mesh); if(r.mtMesh) H.scene.remove(r.mtMesh); if(r.petObj && r.petObj.mesh) H.scene.remove(r.petObj.mesh); if(r.plate) r.plate.remove(); if(r.petObj && r.petObj.plate) r.petObj.plate.remove(); delete COOP.remotes[id]; if(P.ftarget === id) P.ftarget = null; }
function syncPet(r){ const p = r.pet; if(!p){ if(r.petObj){ if(r.petObj.mesh) H.scene.remove(r.petObj.mesh); if(r.petObj.plate) r.petObj.plate.remove(); r.petObj = null; } return; }
  let o = r.petObj; if(!o || o.kind !== p.k){ if(o && o.mesh) H.scene.remove(o.mesh); if(o && o.plate) o.plate.remove();
    const mesh = p.k === "bear" ? makeBearForm() : p.k === "imp" ? makeImp() : p.k === "voidwalker" ? makeVoidwalker() : makeWolf(); if(p.k === "bear") mesh.scale.setScalar(0.85); H.scene.add(mesh);
    o = r.petObj = {kind: p.k, name: (G.PETS[p.k] || {name: "Pet"}).name, x: p.x, z: p.z, r: 0.55, mesh, owner: r.id, walk: 0}; mesh.traverse(m => { if(m.isMesh) m.userData.remotePet = o; }); }
  Object.assign(o, {tx: p.x, tz: p.z, rot: p.rot, hp: p.hp, maxHp: p.mhp, dead: p.dead, mv: p.mv, atk: p.atk});
  if(Math.hypot(o.tx - o.x, o.tz - o.z) > 20){ o.x = o.tx; o.z = o.tz; } }
// draw friends: rebuild their model when their looks change, animate, name plates and health
export function render(){
  for(const r of Object.values(COOP.remotes)){
    if(!r.mesh || r.lk !== looks(r)){ if(r.mesh) H.scene.remove(r.mesh); r.lk = looks(r);
      r.mesh = r.form === "bear" ? makeBearForm() : r.form === "cat" ? makeWolfForm(r.race) : r.form === "leopard" ? makeLeopardForm(r.race) : makeHero(r.race, r.cls, RACES, r.eq || {});
      r.mesh.traverse(m => { if(m.isMesh) m.userData.remote = r; }); H.scene.add(r.mesh); }
    const body = r.gh && r.cx != null, vis = body ? reg(r.cx) === reg(P.x) : sameRegion(r, P) && !r.gh; r.mesh.visible = vis;   // (a friend's spirit is not seen by the living – their body is)
    { const fade = !!(r.meld || r.st); if(fade !== !!r.mesh.userData.faded){ r.mesh.userData.faded = fade;   // a friend in Stealth or Shadowmeld looks faded
      r.mesh.traverse(o => { if(!o.isMesh) return; if(fade){ o.userData.m0 = o.material; o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.4; o.material.depthWrite = false; } else if(o.userData.m0){ o.material = o.userData.m0; o.userData.m0 = null; } }); } }
    if((r.mt || null) !== (r.mtShown || null)){ if(r.mtMesh) H.scene.remove(r.mtMesh); r.mtMesh = r.mt && H.mountMesh ? H.mountMesh(r.mt) : null; if(r.mtMesh) H.scene.add(r.mtMesh); r.mtShown = r.mt || null; }
    r.mesh.userData.animate(r.walk, r.mv, r.ak === "cast" ? 0 : r.atk || 0, r.sit || (r.mt && r.mt !== "ship") ? "sit" : r.jyL > 0.05 && !r.mt ? "jump" : r.pose || null);
    const gy = r.fy != null ? (r.fyS = r.fyS == null ? r.fy : r.fyS + (r.fy - r.fyS) * 0.25) : (r.fyS = null, height(r.x, r.z));   // a friend on a flight is up in the air
    if(body) r.mesh.position.set(r.cx, height(r.cx, r.cz) + 0.3, r.cz); else r.mesh.position.set(r.x, gy + (r.dead ? 0.3 : 0) + (r.fy == null ? r.jyL || 0 : 0), r.z); r.mesh.rotation.set(r.dead ? -1.4 : 0, r.rot, 0);
    if(r.mtMesh){ r.mtMesh.visible = vis; r.mtMesh.position.set(r.x, gy + (r.fy == null ? r.jyL || 0 : 0), r.z); r.mtMesh.rotation.y = r.rot; r.mtMesh.userData.animate(r.walk * 0.75, r.mv, 0); if(r.mt !== "ship") r.mesh.position.y += r.mtMesh.userData.saddle - 0.38; }
    if(!r.plate){ r.plate = document.createElement("div"); r.plate.className = "plate friend"; r.plate.innerHTML = `<span></span><div class="hb"><i></i></div>`; H.hud.appendChild(r.plate); }
    const s = !vis ? {on: false} : body ? H.toScreen(r.cx, height(r.cx, r.cz) + 0.9, r.cz) : H.toScreen(r.x, gy + r.mesh.userData.height + 0.35 + (r.mtMesh ? r.mtMesh.userData.saddle : 0), r.z);
    if(!s.on){ r.plate.style.display = "none"; } else { r.plate.style.display = ""; r.plate.style.left = s.x + "px"; r.plate.style.top = s.y + "px";
      r.plate.firstChild.textContent = `${r.name} (${r.lvl})`; r.plate.lastChild.firstChild.style.width = Math.max(0, Math.min(100, r.hp / (r.mhp || 1) * 100)) + "%"; r.plate.classList.toggle("sel", P.ftarget === r.id); }
    const po = r.petObj;
    if(po){ po.mesh.visible = sameRegion(po, P) && !po.dead; po.mesh.position.set(po.x, height(po.x, po.z), po.z); po.mesh.rotation.y = po.rot; po.mesh.userData.animate(po.walk, po.mv, po.atk || 0);
      if(!po.plate){ po.plate = document.createElement("div"); po.plate.className = "plate friend"; po.plate.innerHTML = `<span></span><div class="hb"><i></i></div>`; H.hud.appendChild(po.plate); }
      const ps = po.mesh.visible ? H.toScreen(po.x, height(po.x, po.z) + po.mesh.userData.height + 0.2, po.z) : {on: false};
      if(!ps.on) po.plate.style.display = "none"; else { po.plate.style.display = ""; po.plate.style.left = ps.x + "px"; po.plate.style.top = ps.y + "px"; po.plate.firstChild.textContent = `${r.name}'s ${po.name}`;
        po.plate.lastChild.firstChild.style.width = Math.max(0, Math.min(100, po.hp / (po.maxHp || 1) * 100)) + "%"; } }
  }
}

// ---------------------------------------------------------------- shared monsters: the host runs them, guests send attacks
let ATK = null;                                  // who is attacking right now (set while the host applies a friend's attack or damage over time)
export const isMe = () => !ATK || ATK === myId();
export const attacker = () => ATK || myId();
export function asAttacker(id, fn){ const old = ATK; ATK = id || null; try{ fn(); } finally{ ATK = old; } }
export const coopMob = m => !!(m && on() && m.nid != null);
export const guestMob = m => COOP.role === "guest" && coopMob(m);
export const targetsMe = m => !coopMob(m) || m.tgtId === myId() || m.tgtId === myId() + ":pet";
const nidMap = new Map(); export function mobByNid(nid){ if(nidMap.size !== mobs.length){ nidMap.clear(); for(const m of mobs) nidMap.set(m.nid, m); } return nidMap.get(nid); }
export function op(kind, m, a){ broadcast({t: "op", op: kind, nid: m.nid, a, from: myId()}); }
function hostOp(d){ const m = mobByNid(d.nid); if(!m || m.dead) return; const a = d.a || [];
  asAttacker(d.from, () => {
    if(d.op === "dmg"){ hostPetAtk = !!a[3]; hostThMult = a[4] || 1; G.damageMob(m, a[0], a[1], a[2]); hostPetAtk = false; hostThMult = 1; }
    else if(d.op === "taunt") hostTaunt(m, d.from + ":pet");
    else if(d.op === "ptaunt") hostTaunt(m, d.from);
    else if(d.op === "dot") G.dot(m, a[0], a[1], a[2], a[3], true, true);
    else if(d.op === "slow") G.slow(m, a[0], a[1]); else if(d.op === "root") G.root(m, a[0], a[1]); else if(d.op === "stun") G.stun(m, a[0]); else if(d.op === "fear") G.fear(m, a[0], a[1], a[2]); else if(d.op === "poly") G.polymorph(m, a[0]); else if(d.op === "curse") G.curse(m, a[0]); }); }
let hostPetAtk = false, hostThMult = 1;
const PET_THREAT = {bear: [4, 0.8], wolf: [0.5, 1], imp: [0.4, 1], voidwalker: [4.5, 0.8]};
export function threat(m, amt, petAtkLocal, mult = 1){
  const id = attacker(), mine = id === myId(), r = COOP.remotes[id], petAtk = petAtkLocal || hostPetAtk; amt *= mult * hostThMult;
  const pk = mine ? (G.getPet() && !G.getPet().dead ? G.getPet().kind : null) : (r && r.pet && !r.pet.dead ? r.pet.k : null);
  m.threat = m.threat || {};
  if(petAtk){ const k = id + ":pet"; m.threat[k] = (m.threat[k] || 0) + amt * (pk ? PET_THREAT[pk][0] : 1); return; }
  const tank = mine ? (S.cur.cls === "warrior" || P.form === "bear") : r && (r.cls === "warrior" || r.form === "bear");
  m.threat[id] = (m.threat[id] || 0) + amt * (tank ? 2 : 1) * (pk ? PET_THREAT[pk][1] : 1); }
function hostTaunt(m, id){ m.threat = m.threat || {}; const top = Math.max(0, ...Object.values(m.threat), ...Object.values(m.botTh || {})); m.threat[id] = Math.max(m.threat[id] || 0, top * 1.3 + 40); m.tauntT = 3; m.tauntId = id; m.botTauntT = 0;
  if(m.state === "idle"){ G.aggro(m); G.social(m); } }
export function tauntMe(m){ if(COOP.role === "guest") op("ptaunt", m, []); else hostTaunt(m, myId()); }
export function taunt(m){ if(COOP.role === "guest") op("taunt", m, []); else hostTaunt(m, myId() + ":pet"); }
// everyone a monster could go after: you, your pet, friends and their pets in the same place
export function cands(m){
  const L = [], inC = reg(m.x), pet = G.getPet();
  if(H.running() && !P.dead && !P.flying && !P.buffs.meld && reg(P.x) === inC) L.push({id: myId(), e: P, me: true, lvl: S.cur.level, stealth: !!P.buffs.stealth});
  if(pet && !pet.dead && !P.flying && reg(pet.x) === inC) L.push({id: on() ? myId() + ":pet" : "pet", e: pet, pet: true, mine: true});
  if(coopMob(m)) for(const r of Object.values(COOP.remotes)){
    if(!r.dead && !r.meld && r.fy == null && reg(r.x) === inC) L.push({id: r.id, e: r, lvl: r.lvl, stealth: !!r.st});
    const po = r.petObj; if(po && !po.dead && reg(po.x) === inC) L.push({id: r.id + ":pet", e: po, pet: true, owner: r.id}); }
  for(const b of H.bots ? H.bots() : []) if(!b.dead && reg(b.x) === inC) L.push({id: b.id, e: b, bot: true, lvl: b.lvl});   // dungeon companions
  return L; }
// with companions: the highest threat wins (a new target needs 10% more than the current one); a companion's Taunt forces it for a moment
function botPick(m, L){ const co = coopMob(m);
  if(m.meTauntT > 0 && !co){ const c = L.find(c => c.me); if(c) return c; }
  if(m.botTauntT > 0){ const c = L.find(c => c.id === m.botTauntId); if(c) return c; }
  if(m.tauntT > 0){ const c = L.find(c => co && m.tauntId ? c.id === m.tauntId : c.pet); if(c) return c; }
  const th = c => c.bot ? ((m.botTh || {})[c.id] || 0) : co ? ((m.threat || {})[c.id] || 0) : c.me ? (m.thMe || 0) * (H.tankMult ? H.tankMult() : 1) : c.pet ? (m.thPet || 0) : 0;
  let best = null, bv = 0; for(const c of L){ const v = th(c); if(v > bv){ bv = v; best = c; } }
  const cur = L.find(c => c.id === m.tgtId), need = best && Math.hypot(m.x - best.e.x, m.z - best.e.z) < 5 ? 1.1 : 1.3;   // to pull it away: 110% of the current target's threat in melee, 130% from range
  if(cur && th(cur) > 0 && bv < th(cur) * need) return cur;
  if(best) return best; if(hasList(m)) return null; let bd = 1e9; for(const c of L){ const d = Math.hypot(m.x - c.e.x, m.z - c.e.z); if(d < bd){ bd = d; best = c; } } return best; }
// in co-op a monster in a fight only goes after those on its threat list (attacked it, healed or buffed someone it fights, or came close); nobody left: it resets
const hasList = m => coopMob(m) && !!((m.threat && Object.keys(m.threat).length) || (m.botTh && Object.keys(m.botTh).length));
export function mobTarget(m){
  if(m.threat){ if(P.dead) delete m.threat[myId()]; for(const r of Object.values(COOP.remotes)) if(r.dead) delete m.threat[r.id]; }   // dying wipes your threat
  else if(P.dead) m.thMe = 0;
  const L = cands(m); if(!L.length) return null;
  // Shadowmeld: the one it was fighting faded away and nobody else has fought it – it gives up instead of running to someone new
  if(m.threat && !L.some(c => (m.threat[c.id] || 0) > 0)){ const melded = id => id === myId() ? !!P.buffs.meld : !!(COOP.remotes[id] && COOP.remotes[id].meld);
    if(Object.keys(m.threat).some(id => m.threat[id] > 0 && melded(id))) return null; }
  if(L.length === 1) return L[0];
  if(L.some(c => c.bot)) return botPick(m, L);
  if(!coopMob(m)){ const e = G.mobTarget(m); return L.find(c => c.e === e) || L[0]; }      // alone: you and your pet (old rules)
  if(m.tauntT > 0 && m.tauntId){ const c = L.find(c => c.id === m.tauntId); if(c) return c; }
  if(m.threat){ let best = null, bv = 0; for(const c of L){ const v = m.threat[c.id] || 0; if(v > bv && Math.hypot(m.x - c.e.x, m.z - c.e.z) < 30){ bv = v; best = c; } } if(best) return best; }
  if(hasList(m)) return null;
  let best = null, bd = 1e9; for(const c of L){ const d = Math.hypot(m.x - c.e.x, m.z - c.e.z); if(d < bd){ bd = d; best = c; } } return best; }
// coming close to a monster in a fight puts you on its threat list
export function nearList(m){ if(!coopMob(m) || COOP.role === "guest") return; for(const c of cands(m)) if(!c.pet && !c.bot && Math.hypot(m.x - c.e.x, m.z - c.e.z) < 5 && !((m.threat || {})[c.id] > 0)){ m.threat = m.threat || {}; m.threat[c.id] = 1; } }
export function mobAttack(m, c, dmg, kind){
  if(c.bot) return H.botHurt(c.e, dmg, m);
  if(c.pet && c.owner) sendTo(c.owner, {t: "phit", to: c.owner, nid: m.nid, dmg});
  else if(c.pet) G.petDamage(dmg, m);
  else if(c.me) G.playerDamage(dmg, m, kind);
  else sendTo(c.id, {t: "hit", to: c.id, nid: m.nid, dmg, kind}); }
// who shares a kill: everyone alive nearby (in the crypt: everyone inside). Returns the host's own share (0 = the host gets nothing).
export function killShare(m){ if(!coopMob(m) || COOP.role !== "host") return 1;
  const inC = reg(m.x), near = e => reg(e.x) === inC && (inC || Math.hypot(e.x - m.x, e.z - m.z) < 65);
  const meIn = !P.dead && near(P), ids = Object.values(COOP.remotes).filter(r => !r.dead && near(r)).map(r => r.id);
  const n = ids.length + (meIn ? 1 : 0); if(ids.length) broadcast({t: "kill", nid: m.nid, n, to: ids});
  return meIn ? n : 0; }
// ---------------------------------------------------------------- dungeon loot: elites and bosses drop ONE piece of gear for the group, and everyone rolls Need / Greed / Pass
const ROLLS = {};                    // (host) open rolls: rid → {item, ids, answers, t}
// ---------------------------------------------------------------- corpse loot: one shared pile per corpse. In co-op the host makes it and decides who gets what;
// equipment of Uncommon (green) quality or better is rolled for (Need / Greed / Pass) when more than one player shares the kill
const lootIdsFor = m => { if(!coopMob(m)) return [myId()]; const inC = reg(m.x), near = e => reg(e.x) === inC && (inC || Math.hypot(e.x - m.x, e.z - m.z) < 65);
  return [...(!P.dead && near(P) ? [myId()] : []), ...Object.values(COOP.remotes).filter(r => !r.dead && near(r)).map(r => r.id)]; };
const sendLoot = m => { if(coopMob(m)) broadcast({t: "loot", nid: m.nid, loot: m.loot, ids: m.lootIds}); H.lootChanged(m); };
export function makeLoot(m){
  if(coopMob(m) && COOP.role !== "host") return;                                            // guests get the pile from the host
  const L = G.rollLoot(m), ids = lootIdsFor(m); m.loot = L; m.lootIds = ids;
  if(ids.length > 1) for(const it of L.gear.filter(it => it.q >= 2)){ L.gear = L.gear.filter(x => x !== it); startRoll(it, ids, m.name); }
  sendLoot(m); }
export const canLoot = m => !!(m && m.dead && m.loot && (m.lootIds || []).includes(myId()));
// take something from a corpse: ["gold"], ["item", key] or ["gear", id]
export function takeLoot(m, what){
  if(!canLoot(m)) return false;
  if(!G.lootFits(m.loot, what)){ H.err("Your bags are full"); return false; }
  if(coopMob(m) && COOP.role === "guest"){ broadcast({t: "take", nid: m.nid, what, id: myId()}); return true; }   // the host decides who gets it
  hostTake(m, what, myId()); return true; }
function hostTake(m, what, id){ const L = m.loot; if(!L || !m.dead) return; const give = g => { if(id === myId()) G.receiveLoot(g, m.name); else sendTo(id, {t: "give", to: id, give: g, from: m.name}); };
  if(what[0] === "gold" && L.gold){ const ids = (m.lootIds || [id]).filter(i => i === myId() || COOP.remotes[i]), n = Math.max(1, ids.length), each = Math.floor(L.gold / n), rest = L.gold - each * n; L.gold = 0;   // gold is shared by everyone who shared the kill
    for(const i of ids){ const g = each + (i === id ? rest : 0); if(!g) continue; if(i === myId()) G.receiveLoot({gold: g}, m.name); else sendTo(i, {t: "give", to: i, give: {gold: g}, from: m.name}); }
    if(!ids.includes(id)) give({gold: each + rest}); }
  else if(what[0] === "item" && L.items[what[1]]){ give({item: what[1], n: L.items[what[1]]}); delete L.items[what[1]]; }
  else if(what[0] === "gear"){ const it = L.gear.find(x => x.id === what[1]); if(it){ L.gear = L.gear.filter(x => x !== it); give({gear: it}); } }
  sendLoot(m); }
function startRoll(item, ids, from){
  const rid = "r" + Date.now() + Math.random().toString(36).slice(2, 6), msg = {t: "roll", rid, item, ids, from, names: Object.fromEntries(ids.map(id => [id, id === myId() ? S.cur.name : (COOP.remotes[id] || {}).name]))};
  ROLLS[rid] = {item, ids, answers: {}, t: performance.now(), from, names: msg.names}; broadcast(msg); if(ids.includes(myId())) H.rollShow(msg); }
export function dungeonLoot(m){
  const elite = m.boss ? "boss" : "elite";
  let ids;
  if(!coopMob(m)) ids = [myId()];
  else { if(COOP.role !== "host") return; const inC = reg(m.x), near = e => reg(e.x) === inC && (inC || Math.hypot(e.x - m.x, e.z - m.z) < 65);
    ids = [...(!P.dead && near(P) ? [myId()] : []), ...Object.values(COOP.remotes).filter(r => !r.dead && near(r)).map(r => r.id)]; }
  if(!ids.length) return;
  const clsOf = id => id === myId() ? S.cur.cls : (COOP.remotes[id] || {}).cls, cls = clsOf(ids[Math.floor(Math.random() * ids.length)]);
  const item = makeGear({q: rollQuality(elite), il: m.lvl, cls});
  if(ids.length === 1){ if(!m.loot){ m.loot = {gold: 0, items: {}, gear: []}; m.lootIds = ids; } m.loot.gear.push(item); sendLoot(m); return; }   // alone: it lies on the corpse
  startRoll(item, ids, m.name); }
// your choice: "need", "greed" or "pass"
export function rollChoose(rid, ch){ if(COOP.role === "host" || !on()) rollAnswer(rid, myId(), ch); else broadcast({t: "rollc", rid, id: myId(), ch}); }
function rollAnswer(rid, id, ch){ const R = ROLLS[rid]; if(!R || !R.ids.includes(id) || R.answers[id]) return; R.answers[id] = ch; if(R.ids.every(i => R.answers[i])) resolveRoll(rid); }
function resolveRoll(rid){ const R = ROLLS[rid]; if(!R) return; delete ROLLS[rid];
  const rolls = R.ids.map(id => { const ch = R.answers[id] || "pass"; return [id, ch, ch === "pass" ? 0 : 1 + Math.floor(Math.random() * 100)]; });
  const best = k => rolls.filter(r => r[1] === k).sort((a, b) => b[2] - a[2])[0], w = best("need") || best("greed");
  rollResult(sendResult({rid, item: R.item, winner: w ? w[0] : null, rolls, from: R.from, names: R.names})); }
function sendResult(res){ const msg = {t: "rollr", ...res}; broadcast(msg); return msg; }
function rollResult(d){ H.rollHide(d.rid); const nm = id => (d.names && d.names[id]) || (id === myId() ? S.cur.name : (COOP.remotes[id] || {}).name || "Someone");
  const it = d.item, col = QUAL[it.q].color;
  if(d.rolls.length > 1) H.log(d.rolls.map(([id, ch, n]) => `${nm(id)}: ${ch === "pass" ? "pass" : ch + " " + n}`).join(" · "), "#93a4ad");
  if(!d.winner) H.log(`Everyone passed on [${it.n}].`, "#93a4ad");
  else if(d.winner === myId()) G.gainGear(it, `You won`);
  else H.log(`${nm(d.winner)} won [${it.n}].`, col); }
export function rollTick(){ const now = performance.now(); for(const [rid, R] of Object.entries(ROLLS)) if(now - R.t > 30000) resolveRoll(rid); }   // (30 sec to choose)
// host → guests: monsters near any guest, 10 times a second
const ST = {idle: 0, chase: 1, return: 2, dead: 0};
function hostMobs(){ const rs = Object.values(COOP.remotes); if(!rs.length) return; const out = [], now = performance.now();
  for(const m of mobs){ if(m.nid == null) continue;
    if(!rs.some(r => reg(r.x) === reg(m.x) && Math.hypot(r.x - m.x, r.z - m.z) < 90)) continue;
    const e = [m.nid, +m.x.toFixed(2), +m.z.toFixed(2), Math.round(m.hp), ST[m.state] || 0, m.dead ? 1 : 0, +m.rot.toFixed(2), m.moving ? 1 : 0, m.tgtId || 0,
      m.nova ? [+m.nova.t.toFixed(2), +m.nova.x.toFixed(1), +m.nova.z.toFixed(1)] : 0, +m.stunT.toFixed(1), +m.rootT.toFixed(1), +m.slowT.toFixed(1), m.dots.map(d => [d.key, d.left]), +(m.attackAnim || 0).toFixed(2), m.slowPct || 0, m.maxHp, m.state === "chase" && (m.threat || m.botTh) ? Object.entries({...m.threat, ...m.botTh}).map(([k, v]) => [k, Math.round(v)]) : 0, +(m.freezeT || 0).toFixed(1),
      m.zones && m.zones.length ? m.zones.map(z => [+z.x.toFixed(1), +z.z.toFixed(1), +z.t.toFixed(2)]) : 0, (m.enraged ? 1 : 0) + (m.phase || 0) * 2, +(m.fearT || 0).toFixed(1), +(m.polyT || 0).toFixed(1)];
    const k = JSON.stringify(e), age = now - (m.sentT || 0); if(age < 2000 && (k === m.sentK || (m.state === "idle" && !m.dead && age < 400))) continue;   // (unchanged: again every 2 sec; calm ones wandering: 2–3 times a sec)
    m.sentK = k; m.sentT = now; out.push(e); }
  if(out.length) broadcast({t: "mobs", m: out}); }
// host → guests: the host's dungeon companions (drawn on the guests' screens; they are run by the host)
let hadBots = false;
function hostBots(){ const bs = H.bots ? H.bots() : []; if(!bs.length && !hadBots) return; hadBots = bs.length > 0;
  broadcast({t: "bots", b: bs.map(b => ({id: b.id, name: b.name, role: b.role, cls: b.cls, race: b.race, x: +b.x.toFixed(2), z: +b.z.toFixed(2), rot: +b.rot.toFixed(2), hp: Math.round(b.hp), mhp: b.maxHp, mana: Math.round(b.mana),
    dead: !!b.dead, au: H.botAu ? H.botAu(b) : [], mv: !!b.moving, atk: +(b.attackAnim || 0).toFixed(2), ak: b.akind || "melee", dr: !!b.drinking, lvl: b.lvl, cast: b.cast && !b.dead ? [b.cast.name, +(1 - b.cast.t / b.cast.total).toFixed(2)] : 0,
    pet: b.pet ? [+b.pet.x.toFixed(2), +b.pet.z.toFixed(2), +b.pet.rot.toFixed(2), b.pet.moving ? 1 : 0, +(b.pet.attackAnim || 0).toFixed(2)] : 0}))}); }
// a companion heals or resurrects a friend (host)
export function botHealFriend(r, amt, label){ sendFx(r, [["heal", Math.round(amt)]], label); }
export function botRezFriend(r, b){ sendFx(r, [["rez", +b.x.toFixed(2), +b.z.toFixed(2)]], "Resurrection"); }
function applyMobs(list){
  for(const s of list){ const m = mobByNid(s[0]); if(!m) continue;
    const wasDead = m.dead;
    m.nx = s[1]; m.nz = s[2]; if(s[5] || wasDead || Math.hypot(m.nx - m.x, m.nz - m.z) > 15){ m.x = m.nx; m.z = m.nz; }
    if(s[3] < m.hp) m.flash = 0.15; m.hp = s[3]; if(s[16]) m.maxHp = s[16]; m.thSync = s[17] || null; m.freezeT = s[18] || 0;             // (dungeon monsters grow with the group)
    if(s[5] && !wasDead){ m.dead = true; m.state = "dead"; m.deadT = 0; m.dots = []; if(P.target === m){ P.target = null; P.auto = false; } G.burst(m.px, m.py, "#d9c49a", 10); }
    else if(!s[5] && wasDead){ H.respawnVis(m); }
    if(!s[5]){ m.dead = false; m.state = ["idle", "chase", "return"][s[4]]; }
    m.trot = s[6]; m.moving = !!s[7]; m.tgtId = s[8] || null; m.stunT = s[10]; m.rootT = s[11]; m.slowT = s[12]; m.slowPct = s[15]; m.fearT = s[21] || 0; m.polyT = s[22] || 0;
    m.dots = (s[13] || []).map(([key, left]) => ({key, left, per: 0, tick: 1}));
    if(s[14] > (m.attackAnim || 0) + 0.3) m.attackAnim = s[14];
    H.novaVis(m, s[9]); if(m.K.mech){ H.zoneVis(m, s[19] || []); H.bossSync(m, s[20] || 0); }
    m.seenT = performance.now(); } }
export function guestUpd(m, dt){
  m.flash = Math.max(0, (m.flash || 0) - dt); m.attackAnim = Math.max(0, (m.attackAnim || 0) - dt * 3);
  if(m.nx != null && !m.dead){ const k = Math.min(1, dt * 10); m.x += (m.nx - m.x) * k; m.z += (m.nz - m.z) * k; let dr = (m.trot || 0) - m.rot; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); m.rot += dr * k; }
  m.walk = m.moving ? m.walk + dt * (m.state === "chase" ? 10 : 6) : m.walk * 0.85; }

// ---------------------------------------------------------------- healing and buffing each other
let CAP = null;                                  // while set, heals / heal over time / shields / buffs are collected and sent to a friend
export const cap = () => CAP;
export const setCap = c => { CAP = c; };
const FRIENDLY = new Set(["heal", "renew", "pws", "palheal", "touch", "rejuv", "bloom", "healwave", "thorns", "powerinf", "painsupp", "guardian", "swiftmend", "regrowth", "chainheal"]);
// a companion as a friendly target: the host's own, or (guests) the copy the host sends
function botView(id){ if(!id) return null;
  if(COOP.role !== "guest"){ const b = (H.bots ? H.bots() : []).find(b => b.id === id); return b ? {id, bot: true, name: b.name, cls: b.cls, lvl: b.lvl, hp: b.hp, mhp: b.maxHp, dead: !!b.dead, x: b.x, z: b.z, mesh: b.mesh, au: H.botAu ? H.botAu(b) : []} : null; }
  const g = COOP.gbots.find(b => b.id === id); if(!g) return null; const p = H.gbotPos ? H.gbotPos(id) : null; return {...g, bot: true, ...(p || {})}; }
const friendOrBot = id => (on() && COOP.remotes[id]) || botView(id);
function friendSel(){ const r = P.ftarget && friendOrBot(P.ftarget); return r && !r.dead && sameRegion(r, P) ? r : null; }
export const friendTarget = id => FRIENDLY.has(id) ? friendSel() : null;
export function friendRange(id){ const r = friendTarget(id); return !r ? null : Math.hypot(r.x - P.x, r.z - P.z) > 17 ? `${r.name} is too far away`
  : !los(P.x, height(P.x, P.z) + 1.4, P.z, r.x, height(r.x, r.z) + 1.2, r.z) ? `${r.name} is not in line of sight` : null; }
export function castOn(r, a, t){ CAP = {scale: (r.mhp || P.maxHp) / P.maxHp, fx: []}; try{ a.run(t); } finally{ const c = CAP; CAP = null; sendFx(r, c.fx, a.name); healThreat(fxThreat(c.fx), r.id); }
  G.burst(r.x * PXU, r.z * PXU, SCHOOL_COLOR[a.school] || "#fff", 12); }
function sendFx(r, fx, label){ if(!fx.length) return;
  if(r.bot){ if(COOP.role === "guest") broadcast({t: "bfx", to: r.id, from: S.cur.name, label, fx}); else if(H.botFx) H.botFx(r.id, fx, S.cur.name, label); }   // a companion (the host runs it)
  else { const msg = {t: "fx", to: r.id, from: S.cur.name, label, fx}; if(COOP.role === "host") sendTo(r.id, msg); else broadcast(msg); }
  for(const f of fx) if(f[0] === "heal") H.floatText(r, "+" + f[1], "#7be08a"); }
// healing makes threat too: half of what was healed, shared by every monster fighting the one you healed (buffs on someone in a fight: a little)
export const fxThreat = fx => fx.reduce((s, f) => s + (f[0] === "heal" || f[0] === "shield" ? f[1] : f[0] === "hot" ? f[2] + (f[4] || 0) : f[0] === "buff" ? 20 : 0), 0);
export function healThreat(amt, tid){ if(!(amt > 0)) return; amt *= 0.5;
  if(COOP.role === "guest") broadcast({t: "hth", from: myId(), amt, to: tid}); else addHealThreat(myId(), amt, tid); }
function fighting(m, tid){ if(m.dead || m.state !== "chase") return false; if(m.tgtId === tid) return true;
  if(coopMob(m)) return (m.threat && m.threat[tid] > 0) || (m.botTh && m.botTh[tid] > 0);
  return tid === myId() ? (m.thMe > 0 || targetsMe(m)) : tid === "pet" || tid === myId() + ":pet" ? m.thPet > 0 : !!(m.botTh && m.botTh[tid] > 0); }
function addHealThreat(from, amt, tid){ const who = from === myId() ? P : COOP.remotes[from]; if(!who) return;
  const ms = mobs.filter(m => reg(m.x) === reg(who.x) && Math.hypot(m.x - who.x, m.z - who.z) < 60 && fighting(m, tid)); if(!ms.length) return;
  const share = amt / ms.length;
  for(const m of ms){ if(coopMob(m)){ m.threat = m.threat || {}; m.threat[from] = (m.threat[from] || 0) + share; } else if(from === myId()) m.thMe = (m.thMe || 0) + share; } }
// on a monster's threat list (in co-op the host keeps the list; guests get a copy)
export function onList(m, id = myId()){ if(!coopMob(m)) return false; if(COOP.role === "guest") return !!(m.thSync && m.thSync.some(e => e[0] === id && e[1] > 0)); return !!(m.threat && m.threat[id] > 0); }
// War Cry, Holy Wave and the like also reach friends near you (radius in Rimfrost pixels)
export function groupFx(radius, fx, label){
  for(const r of on() ? visible() : []) if(!r.dead && Math.hypot(r.x - P.x, r.z - P.z) * PXU < radius) sendFx(r, fx.map(f => f.slice()), label);
  const bs = COOP.role === "guest" ? COOP.gbots : H.bots ? H.bots() : [];                              // companions too
  for(const b of bs){ const v = botView(b.id); if(v && !v.dead && sameRegion(v, P) && Math.hypot(v.x - P.x, v.z - P.z) * PXU < radius) sendFx(v, fx.map(f => f.slice()), label); } }
// resurrection: a dead friend comes back at the caster's side
function rezTarget(){ const r = on() && P.ftarget && COOP.remotes[P.ftarget]; return r && r.dead ? r : null; }
const corpseOf = r => r.gh && r.cx != null ? {x: r.cx, z: r.cz} : r;          // a friend who released their spirit: the body stays where they died
export function rezCheck(){ if(!on()) return "There is no one to resurrect"; const r = rezTarget(); if(!r) return "Select a dead friend first";
  if(P.combatT > 0) return "You cannot do that in combat"; const cp = corpseOf(r); if(reg(cp.x) !== reg(P.x) || Math.hypot(cp.x - P.x, cp.z - P.z) > 30) return `${r.name} is too far away`; return true; }
export function rezSend(label){ const r = rezTarget(); if(!r) return; sendFx(r, [["rez", +P.x.toFixed(2), +P.z.toFixed(2)]], label); H.log(`You offer to resurrect ${r.name}.`, "#7be08a"); }
function receiveFx(d){ const rz = d.fx.find(f => f[0] === "rez"); if(rz){ if(P.dead && H.rezAt) H.rezAt(rz[1], rz[2], d.from); return; }
  if(P.dead) return;
  for(const f of d.fx){
    if(f[0] === "heal") G.healP(f[1]); else if(f[0] === "healPct") G.healP(P.maxHp * f[1]);
    else if(f[0] === "hot") G.hot(f[1] + "_" + d.from, f[2], f[3], f[4] || 0); else if(f[0] === "hotPct") G.hot(f[1] + "_" + d.from, P.maxHp * f[2], f[3]); else if(f[0] === "shield") G.shieldP(f[1], f[2]); else if(f[0] === "buff") G.buff(f[1], f[2]); }
  G.burst(P.px, P.py, "#9cf07a", 8);
  if(!/^Holy|Totem$|^Tranquility$|^Wild Growth$|^Circle of Healing$|^Divine Hymn$|^Chain Heal$/.test(d.label)) H.log(`${d.from} cast ${d.label} on you.`, "#7be08a"); }
// select a friend as your target (your heals and shields then go to them); toggle: clicking their frame again lets go
export function select(id, toggle){ const was = P.ftarget; P.ftarget = id && !(toggle && was === id) ? id : null; if(P.ftarget){ P.target = null; P.auto = false; } }
export const remoteById = id => friendOrBot(id);

// ---------------------------------------------------------------- party frames under yours, and the co-op window
// a friend's pet: a small health bar and its rage (bear) or energy (wolf)
function petLine(p){ if(!p) return ""; const hp = Math.max(0, Math.min(1, p.hp / (p.mhp || 1))), rs = Math.max(0, Math.min(100, p.res || 0));
  return `<div class="pp"><span>${p.k === "bear" ? "Bear" : "Wolf"}</span><div class="bar"><i style="width:${hp * 100}%;background:${p.dead ? "#555" : "#3fbf5a"}"></i></div><div class="bar r"><i style="width:${rs}%;background:var(--${p.k === "bear" ? "rage" : "energy"})"></i></div></div>`; }
export function partyHUD(){
  const el = document.getElementById("party");
  if(!on()){ el.innerHTML = ""; return; }
  if(P.ftarget && !friendOrBot(P.ftarget)) P.ftarget = null;
  const rs = Object.values(COOP.remotes), key = rs.map(r => [r.id, r.name, r.lvl, Math.round(r.hp), r.mhp, r.dead, reg(r.x), P.ftarget === r.id, r.pet ? [r.pet.k, Math.round(r.pet.hp / (r.pet.mhp || 1) * 50), Math.round((r.pet.res || 0) / 10), r.pet.dead].join(":") : "", r.rt, Math.round((r.rv || 0) / (r.rm || 100) * 50), r.gh].join(",")).join("|");
  if(el.dataset.k === key) return; el.dataset.k = key;
  el.innerHTML = rs.map(r => { const pct = Math.max(0, Math.min(1, r.hp / (r.mhp || 1)));
    return `<div class="pmem ${P.ftarget === r.id ? "sel" : ""}${r.dead ? " dead" : ""}" data-pid="${r.id}" title="Click to select – your heals then go to ${esc(r.name)}"><div class="por xs"><canvas width="96" height="96" data-por="r:${r.id}"></canvas></div><div class="ufb"><div class="n"><b style="color:${CLASSES[r.cls]?.color || "#fff"}">${esc(r.name)}</b><span>${r.gh ? "Spirit" : r.dead ? "Dead" : reg(r.x) !== reg(P.x) ? (reg(r.x) ? "In a dungeon" : "Outside") : "Level " + r.lvl}</span></div><div class="bar"><i style="width:${pct * 100}%;background:${r.dead ? "#555" : "#3fbf5a"}"></i><b>${Math.round(r.hp)} / ${r.mhp}</b></div>${r.rt ? `<div class="bar rs"><i style="width:${Math.max(0, Math.min(100, (r.rv || 0) / (r.rm || 100) * 100))}%;background:var(--${r.rt})"></i><b>${r.rv || 0} / ${r.rm || 100}</b></div>` : ""}${petLine(r.pet)}</div></div>`; }).join("");
}
export function coopHTML(){
  let h = `<h3>Co-op</h3><div class="muted" style="margin-bottom:8px">Play together with friends. One of you hosts and gets a code, the others join with it. You fight the same monsters and share the XP; loot is your own. Left-click a friend (or their frame under yours) to select them: your heals and shields then go to them. Click again to heal yourself.</div>`;
  if(on() || COOP.role === "host"){
    if(COOP.role === "host") h += `<div class="it"><div class="nm"><b style="font-size:26px;letter-spacing:6px;color:var(--frost)">${COOP.code || "…"}</b><small>Your code – give it to your friends.</small></div></div>`;
    else h += `<div class="it"><div class="nm"><b>Joined game ${esc(COOP.code)}</b></div></div>`;
    h += `<h3>Players</h3><div class="it"><div class="nm"><b>${esc(S.cur.name)}</b> <span class="muted">· level ${S.cur.level} ${CLASSES[S.cur.cls].name} · you</span></div></div>`;
    for(const r of Object.values(COOP.remotes)) h += `<div class="it"><div class="nm"><b style="color:#7fc4ff">${esc(r.name)}</b> <span class="muted">· level ${r.lvl} ${CLASSES[r.cls]?.name || ""}${reg(r.x) ? " · in a dungeon" : ""}</span></div></div>`;
    h += `<div class="muted" style="margin:8px 0">${esc(COOP.status)}</div><button class="sbtn" data-act="coopleave">Leave co-op</button>`;
  } else {
    h += `<h3>Host a game</h3><button class="sbtn pri" data-act="coophost" ${COOP.busy ? "disabled" : ""}>Host</button>`;
    h += `<h3>Join a friend</h3><div class="row"><input id="coopcode" maxlength="5" placeholder="Code" autocomplete="off" spellcheck="false" style="text-transform:uppercase;letter-spacing:4px;width:120px;font:700 18px 'Alegreya Sans';padding:5px 10px;background:#0d1216;color:var(--text);border:1px solid var(--line);border-radius:6px"><button class="sbtn" data-act="coopjoin" ${COOP.busy ? "disabled" : ""}>Join</button></div>`;
    if(COOP.status) h += `<div class="muted" style="margin-top:8px">${esc(COOP.status)}</div>`;
  }
  return h;
}

// ---------------------------------------------------------------- trading with a friend: both put in equipment, items and gold, and both must accept
export const TR = {with: null, name: "", open: false, req: null, mine: {gear: [], items: {}, gold: 0}, theirs: {gear: [], items: {}, gold: 0}, myOk: false, theirOk: false};
import {ITEMS, QUAL} from "./items.js";
function tsend(to, k, extra){ const msg = Object.assign({t: "trade", to, from: myId(), name: S.cur.name, k}, extra || {}); if(COOP.role === "host") sendTo(to, msg); else broadcast(msg); }
const resetOffers = () => { TR.mine = {gear: [], items: {}, gold: 0}; TR.theirs = {gear: [], items: {}, gold: 0}; TR.myOk = TR.theirOk = false; };
export function tradeRequest(id){ const r = COOP.remotes[id]; if(!r) return;
  if(Math.hypot(r.x - P.x, r.z - P.z) > 10) return H.err(`Get closer to ${r.name} to trade`);
  if(TR.open) return H.err("You are already trading");
  TR.with = id; TR.name = r.name; TR.open = false; TR.waiting = true; resetOffers(); tsend(id, "req"); H.log(`You asked ${r.name} to trade.`, "#9fd6e8"); H.openTrade(); }
function tradeData(d){
  if(d.to !== myId()){ if(COOP.role === "host") sendTo(d.to, d); return; }
  if(d.k === "req"){ if(TR.open){ tsend(d.from, "decline", {why: "busy"}); return; } TR.req = {id: d.from, name: d.name}; H.log(`${d.name} wants to trade with you.`, "#9fd6e8"); H.openTrade(); return; }
  if(d.from !== TR.with && d.k !== "accept") return;
  if(d.k === "accept" && TR.with === d.from){ TR.open = true; TR.waiting = false; resetOffers(); H.log(`Trading with ${d.name}.`, "#9fd6e8"); }
  else if(d.k === "decline"){ H.log(`${TR.name} ${d.why === "busy" ? "is busy" : "declined the trade"}.`, "#93a4ad"); closeTrade(); }
  else if(d.k === "offer"){ TR.theirs = d.offer; TR.myOk = TR.theirOk = false; }
  else if(d.k === "ok"){ TR.theirOk = true; if(TR.myOk) finishTrade(); }
  else if(d.k === "cancel"){ H.log(`${TR.name} cancelled the trade.`, "#93a4ad"); closeTrade(); }
  refresh(); H.openTrade(); }
export function answerTrade(yes){ const q = TR.req; if(!q) return; TR.req = null;
  if(!yes){ tsend(q.id, "decline"); refresh(); return; }
  TR.with = q.id; TR.name = q.name; TR.open = true; TR.waiting = false; resetOffers(); tsend(q.id, "accept"); H.log(`Trading with ${q.name}.`, "#9fd6e8"); refresh(); }
function closeTrade(){ TR.with = null; TR.open = false; TR.waiting = false; resetOffers(); refresh(); }
export function cancelTrade(){ if(TR.with) tsend(TR.with, "cancel"); closeTrade(); }
function sendOffer(){ TR.myOk = TR.theirOk = false; tsend(TR.with, "offer", {offer: TR.mine}); refresh(); }
export function offerGear(id){ const it = S.cur.gear.find(x => x.id === id); if(!it || TR.mine.gear.some(x => x.id === id)) return; TR.mine.gear.push(it); sendOffer(); }
export function unofferGear(id){ TR.mine.gear = TR.mine.gear.filter(x => x.id !== id); sendOffer(); }
export function offerItem(k, n){ const have = S.cur.bag[k] || 0, cur = TR.mine.items[k] || 0, v = Math.max(0, Math.min(have, cur + n)); if(v) TR.mine.items[k] = v; else delete TR.mine.items[k]; sendOffer(); }
export function offerGold(v){ TR.mine.gold = Math.max(0, Math.min(S.cur.gold, Math.floor(+v || 0))); sendOffer(); }
export function acceptTrade(){ if(!TR.open) return;
  const room = G.freeSlots() + TR.mine.gear.length; if(TR.theirs.gear.length + Object.keys(TR.theirs.items).length > room) return H.err("Your bags do not have room for that");
  TR.myOk = true; tsend(TR.with, "ok"); if(TR.theirOk) finishTrade(); refresh(); }
function finishTrade(){
  const c = S.cur, mine = TR.mine, theirs = TR.theirs, name = TR.name;
  // what you give (only what you still have), then what you get
  c.gear = c.gear.filter(x => !mine.gear.some(g => g.id === x.id));
  for(const [k, n] of Object.entries(mine.items)) G.removeItem(k, Math.min(n, c.bag[k] || 0));
  c.gold = Math.max(0, c.gold - mine.gold);
  for(const it of theirs.gear) c.gear.push({...it, st: {...it.st}, id: Math.random().toString(36).slice(2, 10)});
  for(const [k, n] of Object.entries(theirs.items)) if(ITEMS[k]) G.addItem(k, n);
  c.gold += theirs.gold || 0;
  H.log(`Trade with ${name} complete.`, "#7be08a"); H.save(); closeTrade(); }
export function tradeTick(){ if((TR.open || TR.waiting) && TR.with){ const r = COOP.remotes[TR.with]; if(!r || Math.hypot(r.x - P.x, r.z - P.z) > 15){ H.log("Trade cancelled: target is too far away.", "#93a4ad"); cancelTrade(); } } }
const offerHTML = (o, mineSide) => {
  const g = o.gear.map(it => `<div class="it" data-tip="trade:${it.id}">${H.gearImg(it)}<div class="nm"><b style="color:${QUAL[it.q].color}">${esc(it.n)}</b><small>level ${it.il}</small></div>${mineSide ? `<button class="sbtn" data-act="tunoffer" data-id="${it.id}">Take back</button>` : ""}</div>`).join("");
  const it = Object.entries(o.items).map(([k, n]) => `<div class="it">${H.itemImg(k)}<div class="nm"><b>${ITEMS[k] ? ITEMS[k].name : k}</b> <span class="muted">× ${n}</span></div>${mineSide ? `<button class="sbtn" data-act="titem" data-id="${k}" data-n="-1">−1</button>` : ""}</div>`).join("");
  return (g + it) || `<div class="muted">Nothing yet.</div>`; };
export function tradeHTML(){
  if(TR.req && !TR.open) return `<h3>Trade</h3><div class="it"><div class="nm"><b>${esc(TR.req.name)}</b> wants to trade with you.</div><button class="sbtn pri" data-act="tyes">Accept</button><button class="sbtn" data-act="tno">Decline</button></div>`;
  if(TR.waiting) return `<h3>Trade</h3><div class="muted">Waiting for ${esc(TR.name)} to answer…</div><button class="sbtn" data-act="tcancel">Cancel</button>`;
  if(!TR.open) return `<h3>Trade</h3><div class="muted">Right-click a friend who is close to you to ask them to trade.</div>`;
  const c = S.cur;
  let h = `<h3>Trading with ${esc(TR.name)}</h3>`;
  h += `<h3>${esc(TR.name)} offers ${TR.theirOk ? `<span style="color:#7be08a">· accepted</span>` : ""}</h3>${offerHTML(TR.theirs, false)}<div class="muted" style="margin:4px 0">Gold: <b style="color:#ffd36b">${TR.theirs.gold || 0}</b></div>`;
  h += `<h3>You offer ${TR.myOk ? `<span style="color:#7be08a">· accepted</span>` : ""}</h3>${offerHTML(TR.mine, true)}
    <div class="row" style="margin:6px 0">Gold: <input id="tgold" type="number" min="0" max="${c.gold}" value="${TR.mine.gold}" style="width:90px;font:700 14px 'Alegreya Sans';padding:4px 6px;background:#0d1216;color:var(--text);border:1px solid var(--line);border-radius:5px"><button class="sbtn" data-act="tgold">Set</button><span class="muted">you have ${c.gold}</span></div>`;
  h += `<div class="row" style="margin:8px 0"><button class="sbtn pri" data-act="taccept" ${TR.myOk ? "disabled" : ""}>Accept trade</button><button class="sbtn" data-act="tcancel">Cancel</button></div>`;
  const gear = c.gear.filter(it => !TR.mine.gear.some(x => x.id === it.id)), items = Object.keys(c.bag).filter(k => ITEMS[k] && (c.bag[k] - (TR.mine.items[k] || 0)) > 0);
  h += `<h3>Your bag – click to offer</h3>`;
  for(const it of gear) h += `<div class="it" data-tip="gear:${it.id}">${H.gearImg(it)}<div class="nm"><b style="color:${QUAL[it.q].color}">${esc(it.n)}</b><small>level ${it.il}</small></div><button class="sbtn" data-act="toffer" data-id="${it.id}">Offer</button></div>`;
  for(const k of items) h += `<div class="it">${H.itemImg(k)}<div class="nm"><b>${ITEMS[k].name}</b> <span class="muted">× ${c.bag[k] - (TR.mine.items[k] || 0)}</span></div><button class="sbtn" data-act="titem" data-id="${k}" data-n="1">Offer 1</button></div>`;
  if(!gear.length && !items.length) h += `<div class="muted">Your bag is empty.</div>`;
  return h;
}

// ---------------------------------------------------------------- threat meter: everyone's threat on a monster, highest first
const PETNAME = {bear: "Bear", wolf: "Wolf", imp: "Imp", voidwalker: "Voidwalker"};
function thName(id){ const bot = (COOP.role === "guest" ? COOP.gbots : H.bots ? H.bots() : []).find(b => b.id === id); if(bot) return bot.name;
  const pet = id.endsWith(":pet"), oid = pet ? id.slice(0, -4) : id, me = oid === myId();
  const r = COOP.remotes[oid], who = me ? S.cur.name : r ? r.name : "Unknown";
  if(!pet) return who; const k = me ? (G.getPet() && G.getPet().kind) : r && r.pet && r.pet.k; return `${who}'s ${PETNAME[k] || "Pet"}`; }
export function threatList(m){
  if(!m || m.dead) return [];
  let L;
  if(coopMob(m)){ const src = COOP.role === "guest" ? m.thSync : (m.threat || m.botTh) && Object.entries({...m.threat, ...m.botTh}); if(!src) return [];
    L = src.map(([id, v]) => ({id, name: thName(id), v, me: id === myId(), mine: id === myId() + ":pet"})); }
  else { const pet = G.getPet(); L = [{id: "me", name: S.cur.name, v: m.thMe || 0, me: true}];
    if(pet && !pet.dead) L.push({id: "pet", name: `${S.cur.name}'s ${PETNAME[pet.kind]}`, v: m.thPet || 0, mine: true});
    const bs = H.bots ? H.bots() : []; if(bs.length){ L[0].v *= H.tankMult ? H.tankMult() : 1; for(const b of bs) if(!b.dead) L.push({id: b.id, name: b.name, v: (m.botTh || {})[b.id] || 0}); } }
  L = L.filter(e => e.v > 0).sort((a, b) => b.v - a.v);
  const top = L.length ? L[0].v : 1; for(const e of L) e.pct = Math.round(e.v / top * 100);
  return L; }
