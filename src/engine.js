// The rules of combat, ported from Rimfrost 1: stats, resources, abilities, casting, damage, healing, buffs, druid forms.
// Rimfrost 1 measured everything in pixels; here 1 world unit = PXU pixels, so the ability data can be reused unchanged.
import * as THREE from "three";
import {P, S, E, mobs, PXU} from "./state.js";
import {AB, BARS, CLASSES, HUNTER_MIN, CLASS_DMG, PLAYER_DMG, MANA_COST_MULT, RES_NAME, SCHOOL_COLOR, TALENTS, TIER_NEED, TREES, TALENT_VERSION, TALENT_CLASS_VER, HEAL_AB, BUFF_FX} from "./rimdata.js";
import {ITEMS, LOOT, BEASTS, QUAL, makeGear, rollQuality, canWear, gearTypeName, BACKPACK, BAG_SLOTS, stackMax, rollBag} from "./items.js";
import {makeBearForm, makeWolf, makeImp, makeVoidwalker, makeTotem} from "./models.js";
import {steer} from "./nav.js";
import * as CO from "./coop.js";
import {B, WATER, height, colliders, nearColliders, los} from "./world.js";
import {dgBlocked, regionOf} from "./dungeon.js";
import {clamp} from "./util.js";

let scene = null, H = {};          // H: hooks from main.js (floatText, log, err, banner, onForm, onLevel, onDeath, buildBar)
export function initEngine(sc, hooks){ scene = sc; H = hooks; }
const C = () => S.cur;
export const MAX_LVL = 40;
export const rand = (a, b) => a + Math.random() * (b - a);
export const fmt = n => Math.round(n);
export const rank = id => (C() && C().talents && C().talents[id]) || 0;    // points in a talent
// a talent's strength: its rank, scaled where a talent was spread over more ranks (k: 3 ranks became 5 → each counts 0.6)
const KMAP = {}; const kOf = id => { const cls = C().cls; if(!KMAP[cls]){ KMAP[cls] = {}; for(const t of TALENTS[cls] || []) if(t.k) KMAP[cls][t.id] = t.k; } return KMAP[cls][id] || 1; };
export const T = id => { const r = rank(id); return r ? r * kOf(id) : 0; };
export const teff = k => { let v = 0; for(const t of TALENTS[C().cls]) if(t.eff && t.eff[k]) v += t.eff[k] * rank(t.id); return v; };
// talents that change one ability: abDmg / abHeal / abCost / abCrit (share per rank), abCd / abCast (seconds per rank); "*" = every ability
export const tAb = (kind, id) => { if(!id || !C()) return 0; let v = 0; for(const t of TALENTS[C().cls]){ const o = t[kind]; if(!o) continue; const x = o[id] ?? o["*"]; if(x) v += x * rank(t.id); } return v; };
// the buffs the last talent of each tree teaches (see BUFF_FX in rimdata.js)
const bfx = k => { let v = 0; for(const b in BUFF_FX) if(P.buffs && P.buffs[b] > 0 && BUFF_FX[b][k]) v += BUFF_FX[b][k]; return v; };
export const talentPoints = () => Math.max(0, C().level - 9);
export const talentsSpent = () => Object.values(C().talents || {}).reduce((a, b) => a + b, 0);
export function gearStat(k){ let v = 0; for(const it of Object.values(C().eq || {})) if(it && it.st[k]) v += it.st[k]; return v; }
export const distU = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const pdist = (a, b) => Math.hypot(a.px - b.px, a.py - b.py);
export const sees = (a, b) => los(a.x, height(a.x, a.z) + 1.4, a.z, b.x, height(b.x, b.z) + 1.0, b.z);
// pixel coordinates for the Rimfrost 1 ability code
export function withPx(o){ Object.defineProperties(o, {px: {get(){ return this.x * PXU; }, configurable: true}, py: {get(){ return this.z * PXU; }, configurable: true}}); return o; }

// ---------------------------------------------------------------- moving and colliding (you and the monsters)
export const MAX_UP = 1.1, MAX_DOWN = 1.8;          // steepest slope you, pets and monsters can walk up / down (height per unit)
export function blocked(x, z, fromX, fromZ, r, hop = 0){                             // hop: how high you are in a jump
  const air = hop > 0.2;
  if(x > 500) return fromX < 500 || dgBlocked(x, z, r);                                    // inside the crypt: only its walls
  if(x < B.x0 + 4 || x > B.x1 - 4 || z < B.z0 + 4 || z > B.z1 - 4) return true;
  if(height(x, z) < WATER + 0.1) return true;                                              // no swimming yet
  const step = Math.hypot(x - fromX, z - fromZ); if(step > 0.001){ const sl = (height(x, z) - height(fromX, fromZ)) / step; if(sl > MAX_UP * (air ? 2 : 1) || sl < -MAX_DOWN) return true; }   // (a jump gets you up a short, steeper bump)   // too steep to climb (you can go down steeper slopes than up)
  for(const c of nearColliders(x, z)){ const dx = x - c.x, dz = z - c.z, rr = (c.r + r) ** 2; if(dx*dx + dz*dz >= rr) continue;
    if(air && c.h && c.h < hop + 0.5) continue;                                                // jumping over a low rock
    const ox = fromX - c.x, oz = fromZ - c.z; if(ox*ox + oz*oz < rr && dx*dx + dz*dz >= ox*ox + oz*oz) continue;   // already inside it (landed on it): you can always step out
    return true; }
  return false;
}
// jumping (Space): up and down again in about 0.7 sec; in the air you get over low rocks and short steep bumps
export function jump(){ if((P.dead && !P.ghost) || P.flying || P.jumpY > 0) return;
  if(P.sitting) standUp(); if(P.casting && P.casting.kind !== "mount") cancelCast("Interrupted – you jumped");
  P.jumpV = 5.6; P.jumpY = 0.001; }
export function updJump(dt){ if(!(P.jumpY > 0)) return; P.jumpY += P.jumpV * dt; P.jumpV -= 16 * dt; if(P.jumpY <= 0){ P.jumpY = 0; P.jumpV = 0; } }
export function tryMove(e, dx, dz){ const nx = e.x + dx, nz = e.z + dz, hop = e.jumpY || 0;
  if(!blocked(nx, nz, e.x, e.z, e.r, hop)){ e.x = nx; e.z = nz; return true; }
  if(!blocked(nx, e.z, e.x, e.z, e.r, hop)){ e.x = nx; return true; }                    // slide along walls
  if(!blocked(e.x, nz, e.x, e.z, e.r, hop)){ e.z = nz; return true; }
  return false; }

// ---------------------------------------------------------------- stats
export const xpNeed = l => Math.round((100 + l*l*12 + l*40) * 2);
export const resType = () => P.form === "bear" ? "rage" : P.form === "cat" ? "energy" : CLASSES[C().cls].res;
export const maxRes = type => type === "mana" ? P.maxMana : 100;
export function addRes(type, n){ P[type] = clamp(P[type] + n, 0, maxRes(type)); }
// ---------------------------------------------------------------- attributes (from gear): Strength, Agility, Intellect, Stamina, and spell damage / spell healing
// Strength: 0.5 attack power (warriors, paladins, druids; 0.25 for others) · Agility: 0.5 attack power for hunters (and druids in Bear/Wolf Form), attack crit (30 = 1%) and dodge
// Intellect: 8 mana, spell crit (30 = 1%), and 0.25 spell power for mana users · Stamina: 10 health · Spell Damage: spell power for damage only · Spell Healing: stronger heals
export const STR_FULL = new Set(["warrior", "paladin", "druid", "shaman"]);
export const SICK = 0.25;                 // Resurrection Sickness: everything at 25% for a while
const sickM = () => P.buffs && P.buffs.ressick ? SICK : 1;
export const attr = k => gearStat(k) * sickM();
const usesMana = () => CLASSES[C().cls].res === "mana";
export const strAP = () => attr("str") * (STR_FULL.has(C().cls) ? 0.5 : 0.25);
export const agiAP = () => attr("agi") * (C().cls === "hunter" || C().cls === "rogue" || (C().cls === "druid" && P.form) ? 0.5 : 0.1);
export const intSP = () => usesMana() ? attr("int") * 0.25 : 0;
let HEALING = false;                         // true while a healing ability runs (spell damage then doesn't count, spell healing does)
export const pow = () => 6 + C().level * 2.6 + gearStat("pow") + strAP() + agiAP();
export const spow = () => (6 + C().level * 2.6 + gearStat("sp") + intSP() + (HEALING ? 0 : gearStat("sd"))) * (P.buffs.sage ? 1.2 : 1);
// how much stronger your heals are: spell healing and spell power on gear, Intellect, and healing talents
export const healMult = () => sickM() * (1 + teff("heal") + (gearStat("sh") + gearStat("sp") * 0.5 + intSP()) / (40 + 8 * C().level))
  * (P.buffs && P.buffs.powerinf ? 1.2 : 1) * ((CUR_AB === "heal" || CUR_AB === "renew") ? 1 + 0.05*T("p_empower") : 1) * (1 + relicBonus(CUR_AB)) * (1 + tAb("abHeal", CUR_AB) + bfx("heal"));   // Power Infusion, Empowered Healing, talents
let CUR_AB = null;                           // the ability being used right now
// an idol, relic or totem in the ranged slot that makes this ability stronger
export function relicBonus(ab){ const r = ab && C() && C().eq && C().eq.ranged; return r && r.bonus && r.bonus.ab === ab ? r.bonus.v : 0; }
function genMult(){ let m = (1 + teff("dmg")) * (CLASS_DMG[C().cls] || 1) * PLAYER_DMG; if(C().race === "orc") m *= 1.03; if(P.buffs.bloodrage) m *= 1.2; if(P.buffs.shout) m *= 1.15; if(P.buffs.elixir) m *= 1.2;
  if(P.buffs.avenging) m *= 1.2; if(P.buffs.heroism) m *= 1.2; if(P.buffs.earthstr) m *= 1.1; 
  if(T("wl_master") && pet && !pet.dead && pet.kind === "imp") m *= 1 + 0.03*T("wl_master");   // Master Demonologist with the Imp
  if(P.buffs.enrage) m *= 1 + 0.05*T("w_enrage"); if(P.buffs.vengeance) m *= 1 + 0.03*T("pal_veng");   // Enrage, Vengeance
  if(P.buffs.arcanepower) m *= 1.3; if(P.buffs.powerinf) m *= 1.2; m *= 1 + bfx("dmg");
  return m * sickM(); }
export function tmul(ab, school){
  let m = 1 + tAb("abDmg", ab); const cls = C().cls;
  if(cls === "mage"){ if(school === "fire") m *= 1 + 0.08*T("impFire"); if(school === "frost") m *= 1 + 0.08*T("iceShards"); }
  if(cls === "warrior"){ if(ab === "heroic") m *= 1 + 0.1*T("impHS"); }
  if(cls === "hunter"){ if(ab === "firearrow") m *= 1 + 0.15*T("fireArrows"); }
  if(cls === "priest"){ if(ab === "swp") m *= 1 + 0.1*T("impSWP"); if(school === "shadow") m *= (1 + 0.06*T("shadowWeave")) * (T("shadowform") ? 1.15 : 1); }
  if(cls === "paladin" && school === "holy") m *= 1 + 0.08*T("palHoly");
  if(cls === "druid"){ if(["wrath", "moonfire", "starfire"].includes(ab)) m *= 1 + 0.05*T("moonfury"); if(P.form) m *= 1 + 0.05*T("feral"); if(ab === "wrath" && P.buffs.solar) m *= 1.3;
    if(P.buffs.celestial && !P.form) m *= 1.25; if(ab === "maul" || ab === "mangle" || ab === "bite") m *= 1 + 0.1*T("f_savage"); }
  if(cls === "warlock" && (ab === "agony" || ab === "corruption")) m *= 1 + 0.1*T("wl_agony");
  if(cls === "rogue"){ if(ab === "eviscerate" || ab === "rupture") m *= 1 + 0.1*T("r_evisc"); if(ab === "ambush" || ab === "backstab") m *= 1 + 0.1*T("r_opp"); }
  if(cls === "shaman" && (ab === "searing" || ab === "magma")) m *= 1 + 0.1*T("s_flame");
  if(school) m *= 1 + teff(school); if(P.form) m *= 1 + teff("form");                // specialization talents
  m *= 1 + relicBonus(ab);                                                              // an idol, relic or totem
  return m;
}
export function critChance(m, school){
  let c = 0.05 + gearStat("crit") / 100 + (P.buffs.keen ? 0.05 : 0) + (P.buffs.airgrace ? 0.03 : 0);
  c += (school === "phys" || !school ? attr("agi") : attr("int")) / 3000;             // 30 Agility = +1% attack crit, 30 Intellect = +1% spell crit
  c += 0.03*T("cruelty") + 0.02*T("lethal") + teff("crit") + bfx("crit"); if(P.buffs.reckless) c += 0.3; if(P.form === "bear" || P.form === "cat") c += 0.01*T("f_sharp");
  if(school === "holy") c += 0.03*T("holySpec");
  if(C().cls === "mage" && m && m.freezeT > 0) c += 0.12*T("shatter");
  return c;
}
export function takenMult(){ let m = CLASSES[C().cls].armor; if(P.buffs.stskin) m *= 0.9; if(T("wl_master") && pet && !pet.dead && pet.kind === "voidwalker") m *= 1 - 0.03*T("wl_master"); if(P.form === "bear") m = 0.7 * (1 - 0.05*T("thickHide")); if(P.form === "cat") m = 0.9; if(T("shadowform")) m *= 0.85;
  if(P.buffs.bark) m *= 0.75; m *= 1 - teff("def"); m *= 1 - Math.min(0.25, gearStat("def") / 100); if(P.buffs.ironskin) m *= 0.85; if(P.buffs.stoneform) m *= 0.8;
  if(P.buffs.shieldwall || P.buffs.survival) m *= 0.5; m *= 1 - bfx("taken"); if(P.buffs.painsupp) m *= 0.6; if(T("pal_ardent") && P.hp < P.maxHp * 0.35) m *= 0.7;   // Shield Wall, Pain Suppression, Ardent Defender
  return m; }
const DESTRO = new Set(["shadowbolt", "immolate", "soulfire", "rainfire", "shadowburn", "conflagrate"]);   // Cataclysm
const manaScale = () => (100 + C().level * 22) / 122 * MANA_COST_MULT;
export function costOf(id){ const a = AB[id]; let c = a.cost || 0;
  const mana = (a.res || CLASSES[C().cls].res) === "mana";
  if(mana && c > 0){ if(freeBuff(id)) return 0; if(P.buffs.arcanepower) c *= 1.3; if(!a.cast) c *= 1 - 0.04*T("p_agility"); if(P.efocusN > 0) c *= 1 - 0.15*T("s_efocus"); }
  if(P.buffs.berserk && (a.res === "rage" || a.res === "energy")) c *= 0.7;
  if(id === "claw" || id === "rake") c -= 5*T("f_shred"); if(id === "maul") c -= 2*T("f_shred"); if(mana && (id === "touch" || id === "tranquility")) c *= 1 - 0.03*T("r_tranq");
  if(mana && a.school === "frost") c *= 1 - 0.05*T("m_frostchan"); if(C().cls === "hunter") c *= 1 - 0.1*T("efficiency"); if(id === "sinister") c -= 3*T("r_impss"); if(DESTRO.has(id)) c *= 1 - 0.03*T("wl_cata"); c *= 1 - tAb("abCost", id); if((a.res || CLASSES[C().cls].res) === "mana") c *= manaScale(); return Math.round(Math.max(0, c)); }
export function castTime(id){ let c = AB[id].cast || 0; if(!c) return 0;
  if(["fireball", "frostbolt", "pyroblast"].includes(id)) c -= 0.25*T("quickCast");
  if(["wrath", "starfire"].includes(id)){ c -= 0.1*T("naturesGrace"); if(P.buffs.celestial) c *= 0.5; }
  if(id === "touch") c -= 0.25*T("r_nurture"); if(C().cls === "druid" && HEAL_AB.has(id)) c *= 1 - 0.02*T("r_mother");
  if(id === "palheal") c -= 0.3*T("palQuick");
  if(id === "shadowbolt" || id === "soulfire") c -= 0.1*T("wl_bane");
  if(id === "lightning" || id === "chain") c -= 0.1*T("s_lmastery");
  if((id === "summonimp" || id === "summonvoid") && T("wl_dom")) c -= 1.5*T("wl_dom");
  if(id === "heal") c -= 0.1*T("p_empower");
  if(P.buffs.borrowed) c *= 1 - 0.1*T("p_borrowed"); if(P.buffs.powerinf) c *= 0.8;
  c -= tAb("abCast", id); c *= 1 - bfx("haste");
  if(instantBuff(id)) c = 0;                                                      // Hot Streak, Nightfall, Presence of Mind …
  return Math.max(0, c); }
export function cdOf(id){ let c = (AB[id].cd || 0) - tAb("abCd", id);
  if(id === "disengage") c -= 5*T("h_idis"); if(id === "vanish" || id === "evasion") c -= 30*T("r_elusive"); if(id === "bloom") c -= 5*T("d_ilb"); if(id === "hurricane") c -= 3*T("b_gale"); if(id === "bash") c -= 5*T("f_brutal"); if(id === "shieldbash") c -= 3*T("w_bash");
  return Math.max(0, c); }
// ---------------------------------------------------------------- talent procs: "your next X is instant", "your next spell is free"
const INSTANT = {hotstreak: ["pyroblast"], nightfall: ["shadowbolt"], backlash: ["shadowbolt", "soulfire"], steadyaim: ["aimed"], surge: ["smite"], owlkin: ["starfire"], lunar: ["starfire"], shooting: ["starfire"],
  artofwar: ["palheal"], maelstrom: ["lightning", "healwave"], presence: "*", emastery: "*", archmage: "*", nswift: ["wrath", "starfire", "touch", "roots"], ancswift: ["lightning", "healwave", "chain"]};
const FREE = {clearcast: "*", surge: ["smite"], innerfocus: "*", archmage: "*"};
const fits = (list, id) => list === "*" || list.includes(id);
function instantBuff(id){ if(!AB[id].cast || /^summon|^call|^dismiss|resurrection|revive|redemption/.test(id)) return null;   // (never summons or resurrections)
  for(const k in INSTANT) if(P.buffs[k] && fits(INSTANT[k], id)) return k; return null; }
function freeBuff(id){ for(const k in FREE) if(P.buffs[k] && fits(FREE[k], id)) return k; return null; }
const chance = p => Math.random() < p;
function proc(key, dur, msg, color = "#ffd36b"){ const had = P.buffs[key]; buff(key, dur); if(!had && msg) H.log(msg, color); }
// a buff like Arcane Concentration or Hot Streak is used up by the ability it works on
function useProcs(id){ const a = AB[id];
  const inst = a.cast ? instantBuff(id) : null; if(inst) delete P.buffs[inst];
  const fr = a.cost > 0 && (a.res || CLASSES[C().cls].res) === "mana" ? freeBuff(id) : null; if(fr && fr !== inst){ delete P.buffs[fr]; if(fr === "innerfocus") P.ifCrit = true; }
  if(inst === "archmage" && fr === "archmage"){ /* both at once */ }
  if(a.cast && P.buffs.borrowed) delete P.buffs.borrowed;
  if(P.efocusN > 0 && a.cost > 0 && (a.res || CLASSES[C().cls].res) === "mana" && --P.efocusN <= 0) delete P.buffs.efocus;
  // after the ability: new procs
  if(T("m_arch") && a.cost > 0 && C().cls === "mage" && !fr){ P.archN = (P.archN || 0) + 1; if(P.archN >= 3){ P.archN = 0; proc("archmage", 30, "Archmage: your next spell is instant and costs no mana.", "#c8a8ff"); } }
  if(id === "pws" && T("p_borrowed")) proc("borrowed", 15);
  if(id === "healwave" && T("s_earthliving")) hot("earthliving", P.maxHp * 0.25 * healMult() * 0.1 * T("s_earthliving"), 6);
}
// talents that react when you hit something
let EXTRA = false;                                  // (a second strike from Sweeping Strikes or Lightning Overload doesn't trigger more of them)
function afterHit(m, base, amt, crit, school, ab){ if(EXTRA) return; const cls = C().cls, a = AB[ab], spell = a && school !== "phys" && (a.res || CLASSES[cls].res) === "mana", melee = ab === "auto" || (a && a.range <= 70 && a.tgt === "enemy");
  if(cls === "mage"){ if(spell && chance(0.03*T("m_conc"))) proc("clearcast", 15, "Clearcasting: your next spell costs no mana.", "#c8a8ff");
    if(school === "fire" && a && chance(0.03*T("m_impact"))) stun(m, 2);
    if(ab === "frostbolt" && chance(0.05*T("m_frostbite"))) root(m, 3, true); }
  if(cls === "warrior"){ if(ab === "auto" && chance(0.08*T("w_unbridled"))) addRes("rage", 5);
    if(melee && chance(0.03*T("w_sudden"))) proc("sudden", 10, "Sudden Death: Stroke of Mercy can be used on any target.");
    if(crit && T("w_enrage")) buff("enrage", 8); if(crit && T("w_flurry")){ P.flurryN = 3; P.flurryK = 0.1*T("w_flurry"); buff("flurry", 15); } }
  if(cls === "hunter"){ if(crit && T("h_thrill")) addRes("focus", 5*T("h_thrill")); if(crit && ab === "aimed" && T("trueshot")) delete P.cds.aimed;
    if(ab === "steady" && chance(0.05*T("h_isteady"))) proc("steadyaim", 10, "Your next Aimed Shot is instant.");
    if(ab === "multishot" && T("h_barrage")) slow(m, 0.25*T("h_barrage"), 4); }
  if(cls === "priest"){ if(crit && chance(0.2*T("p_surge"))) proc("surge", 15, "Surge of Light: your next Smite is instant and free.", "#fff2b0");
    if(school === "shadow" && T("p_vamp")) healP(amt * 0.05*T("p_vamp")); }
  if(cls === "paladin"){ if(crit && school === "holy" && T("pal_illum")) addRes("mana", P.maxMana * 0.03);
    if(crit && T("pal_veng")) buff("vengeance", 10);
    if(melee && chance(0.1*T("pal_vindic")) && !CO.guestMob(m)) m.weakT = Math.max(m.weakT || 0, 10);
    if(crit && melee && chance(0.2*T("pal_aow"))) proc("artofwar", 15, "The Art of War: your next Light's Mending is instant."); }
  if(cls === "druid"){ if(spell && !P.form && chance(0.02*T("d_omen"))) proc("clearcast", 15, "Omen of Clarity: your next spell costs no mana.", "#9cf07a");
    if(crit && T("d_eclipse")){ if(ab === "wrath") proc("lunar", 15, "Lunar Eclipse: your next Starfall is instant.", "#c8a8ff"); if(ab === "starfire") proc("solar", 10, "Solar Eclipse: Nature's Wrath deals 30% more damage.", "#ffd36b"); }
    if(crit && P.form === "cat" && chance(0.5*T("d_primal"))) addCP(m); if(crit && P.form === "bear" && T("d_primal")) addRes("rage", 5*T("d_primal"));
    if(crit && P.form && T("d_leader") && !P.buffs.leaderCd){ healP(P.maxHp * 0.04); P.buffs.leaderCd = 6; }
    if((ab === "maul" || ab === "claw") && T("d_infected")) slow(m, 0.25*T("d_infected"), 8); }
  if(cls === "rogue"){ if(crit && CP_BUILD.has(ab) && chance([0, 0.33, 0.66, 1][T("r_seal")])) addCP(m); }
  if(cls === "shaman"){ if(crit && spell && T("s_efocus")){ P.efocusN = 2; buff("efocus", 15); }
    if(melee && chance(0.06*T("s_maelstrom"))) proc("maelstrom", 30, "Maelstrom Weapon: your next Lightning Bolt or Healing Wave is instant.", "#cfe8ff");
    if(crit && T("s_flurry")){ P.flurryN = 3; P.flurryK = 0.3; buff("flurry", 15); }
    if((ab === "lightning" || ab === "chain") && T("s_overload") && chance(0.2)){ EXTRA = true; try{ hit(m, base * 0.5, school, ab); } finally{ EXTRA = false; } } }
  // Sweeping Strikes and Blade Flurry: the attack also strikes a nearby enemy
  if(melee && ((P.sweepN > 0 && P.buffs.sweep) || P.buffs.bladeflurry)){ let o = null, bd = 3.5; for(const x of mobs){ if(x === m || x.dead || x.state !== "chase" || x.polyT > 0) continue; const d = distU(x, m); if(d < bd){ bd = d; o = x; } }
    if(o){ EXTRA = true; try{ damageMob(o, amt, crit, school); } finally{ EXTRA = false; } if(P.buffs.sweep && --P.sweepN <= 0) delete P.buffs.sweep; } }
}
const CP_BUILD = new Set(["sinister", "backstab", "gouge", "ambush", "fanknives", "claw", "rake", "pounce"]);
// Last Stand: more maximum health for a while (you get the extra health too)
export function lastStand(){ const before = P.maxHp; buff("laststand", 20); recompute(false); P.hp = Math.min(P.maxHp, P.hp + (P.maxHp - before)); }
export function playerSpeed(){ return 7 * (P.form === "cat" ? 1.2 + 0.05*T("f_swift") : P.form === "leopard" ? 1.6 : 1) * (P.mount ? 1.6 : 1) * (P.buffs.dash ? 1.5 : 1) * (P.buffs.sprint ? 1.4 : 1) * (P.ghost ? 1.25 : 1) * (P.devSpeed || 1) * (P.buffs.chill ? 0.6 : 1) * (P.envSpeed || 1) * (P.buffs.stealth ? 0.7 + 0.1*T("r_camo") : 1); }
export function recompute(full){
  const c = CLASSES[C().cls]; let hp = (80 + C().level * 22) * c.hp + gearStat("hp") + gearStat("sta") * 10;
  if(C().race === "dwarf") hp *= 1.08;
  hp *= 1 + 0.06*T("toughness") + 0.06*T("endurance") + 0.03*T("naturalist") + teff("hp");
  if(P.form === "bear") hp *= 1.6 * (1 + 0.03*T("f_fittest"));
  if(P.buffs && P.buffs.laststand) hp *= 1.3;
  const pct = P.maxHp ? P.hp / P.maxHp : 1;
  hp *= sickM();
  P.maxHp = Math.round(hp); P.hp = full ? P.maxHp : Math.max(1, P.maxHp * pct);
  let mana = 100 + C().level * 22 + gearStat("mana") + gearStat("int") * 8; mana *= 1 + 0.1*T("arcMind") + 0.1*T("spiritual") + 0.1*T("palWis") + teff("mana");
  mana *= sickM();
  P.maxMana = Math.round(mana); P.mana = full ? P.maxMana : Math.min(P.mana, P.maxMana);
}
// every ability your class has, and the ones you know at your level (trainers come in stage 4: for now you learn them as you level)
export const allBarIdsFor = cls => cls === "druid" ? [...new Set([...BARS.druid, ...BARS.druid_bear, ...BARS.druid_cat])] : BARS[cls];
export const allBarIds = () => allBarIdsFor(C().cls);
export function learnUpTo(level){ const got = []; for(const id of allBarIds()) if(AB[id].lvl <= level && !C().learned.includes(id)){ C().learned.push(id); got.push(id); } return got; }
export function barIds(){ const key = C().cls === "druid" && P.form ? "druid_" + P.form : C().cls; return BARS[key].filter(id => C().learned.includes(id)); }

// ---------------------------------------------------------------- the player
export function resetPlayer(x, z){
  Object.assign(P, {x, z, rot: 0, r: 0.4, walk: 0, moving: false, dest: null, path: null, target: null, auto: false, autoT: 0, attackAnim: 0, pose: null,
    hp: 1, maxHp: 0, mana: 0, maxMana: 0, rage: 0, focus: 100, energy: 100, cp: 0, form: null, buffs: {}, cds: {}, gcd: 0, casting: null, castDone: null, mount: null, ghost: false, corpse: null, sickOn: false,
    hots: [], shield: 0, shieldT: 0, combatT: 0, dash: null, leap: null, lastMv: null, dead: false, sitting: false, sitFull: false, potCd: 0});
  for(const k of ["talents", "eq", "bag"]) if(!C()[k]) C()[k] = {};
  if(!C().gear) C().gear = []; if(C().gold == null) C().gold = 0;
  if(!("px" in P)) withPx(P);
  if(!P.cpMap){ P.cpMap = new Map(); delete P.cp; Object.defineProperty(P, "cp", {get(){ return this.cpMap.get(this.target) || 0; }, set(v){ if(v > 0) this.cpMap.set(this.target, v); else this.cpMap.delete(this.target); }, configurable: true}); }
  clearCP(); clearTotems();
  if(!Object.getOwnPropertyDescriptor(P, "fx")) Object.defineProperty(P, "fx", {get(){ return Math.sin(this.rot) >= 0 ? 1 : -1; }});
  recompute(true);
}

// ---------------------------------------------------------------- monsters taking damage
export const aggroRange = m => clamp(9 + (m.lvl - C().level) * 1.2, 5, 13);
export function aggro(m){ if(m.state !== "chase"){ m.state = "chase"; m.path = null; } m.lastHit = H.now(); }
export function engage(m){ if(CO.guestMob(m)){ P.combatT = 6; return; } if(m && !m.dead && m.state === "idle"){ aggro(m); social(m); } if(CO.isMe()) P.combatT = 6; }
export function social(m){ if(m.K && (m.K.passive || m.boss) || m.neutral) return; for(const o of mobs) if(o !== m && !(o.K && o.K.passive) && !o.neutral && !o.dead && o.state === "idle" && (o.kind === m.kind || (m.dg && o.dg && !o.boss)) && distU(o, m) < 7){ aggro(o); if(m.threat) o.threat = Object.fromEntries(Object.keys(m.threat).map(k => [k, 1])); if(m.botTh) o.botTh = Object.fromEntries(Object.keys(m.botTh).map(k => [k, 1])); } }   // (in dungeons a whole pack joins in, whatever its kinds)
const lvlPenalty = m => { const d = m.lvl - C().level; return d > 0 ? Math.max(0.5, 1 - 0.06 * d) : 1; };
// tank abilities that draw extra attention (threat × this)
const THREAT_AB = {mangle: 2.5, maul: 2, swipe: 1.5, heroic: 1.8, shieldbash: 2, quake: 1.5, holyshield: 2, consecrate: 1.5, avengershield: 2, hammer: 1.5};
export function hit(m, base, school, ab){
  if(!m || m.dead) return null;
  if(m.state === "return"){ H.floatText(m, "Evade", "#cfd8dc"); return null; }
  const ld = m.lvl - C().level;
  if(ld > 0 && Math.random() < Math.min(0.35, 0.06 * ld)){ H.floatText(m, "Miss", "#cfd8dc"); engage(m); return null; }
  let amt = base * genMult() * tmul(ab, school) * rand(0.92, 1.08) * lvlPenalty(m);
  let cc = critChance(m, school) + tAb("abCrit", ab); const real = ab && ab !== "auto" && AB[ab] && !EXTRA;
  if(real && P.ifCrit){ cc += 0.25; P.ifCrit = false; }                                   // Inner Focus
  let crit = Math.random() < cc;
  if(real && P.buffs.surecrit){ crit = true; delete P.buffs.surecrit; }                   // Cold Blood, Divine Favor, Elemental Mastery
  if(real && school === "fire" && P.combustN > 0){ crit = true; if(--P.combustN <= 0) delete P.buffs.combust; }   // Combustion
  if(crit) amt *= 2 * (1 + 0.1*(T("r_lethal") + T("wl_ruin")));
  if(crit && pet && !pet.dead && T("h_throat")) pet.res = Math.min(100, pet.res + 10 * T("h_throat"));   // Go for the Throat
  amt = Math.max(1, Math.round(amt));
  { const k = (THREAT_AB[ab] || 1) * (1 + teff("threat")), prev = TH_MULT; TH_MULT = prev * k; try{ damageMob(m, amt, crit, school); } finally{ TH_MULT = prev; } }
  afterHit(m, base, amt, crit, school, ab);
  if(crit){
    if(school === "holy" && T("lightbringer")) healP(amt * 0.3);
    if(school === "fire" && T("ignite")) dot(m, "ignite", amt * 0.15 * T("ignite"), 4, "fire", true);
    if(C().cls === "warrior" && school === "phys" && T("deepWounds")) dot(m, "deep", amt * 0.15 * T("deepWounds"), 4, "phys", true);
    if(T("hotStreak") && (ab === "fireball" || ab === "fireblast")){ buff("hotstreak", 15); H.log("Hot Streak: your next Sunflare is instant.", "#ffb347"); }
  }
  return {amt, crit};
}
export function damageMob(m, amt, crit, school){
  if(m.dead) return;
  if(CO.guestMob(m)){ H.floatText(m, crit ? amt + "!" : "" + amt, crit ? "#ffd36b" : (SCHOOL_COLOR[school] || "#fff"), crit); m.flash = 0.15; P.combatT = 6; CO.op("dmg", m, [amt, crit, school, PET_ATK ? 1 : 0, TH_MULT]); return; }   // a friend hosts this monster
  m.hp -= amt; m.flash = 0.15; m.lastHit = H.now();
  if(m.polyT > 0) m.polyT = 0;                                                            // any damage breaks Polymorph
  if(CO.coopMob(m)) CO.threat(m, amt, PET_ATK, TH_MULT);
  else { if(PET_ATK && pet) m.thPet = (m.thPet || 0) + amt * PETS[pet.kind].threat * TH_MULT; else m.thMe = (m.thMe || 0) + amt * TH_MULT * (!pet || pet.dead ? 1 : PETS[pet.kind].ownerThreat); }
  if(CO.isMe()) H.floatText(m, crit ? amt + "!" : "" + amt, crit ? "#ffd36b" : (SCHOOL_COLOR[school] || "#fff"), crit);
  engage(m);
  if(m.hp <= 0) killMob(m);
}
// a companion's hit (see the dungeon companions in main.js): its own threat; the kill and its rewards are yours
// Taunt, Growl and Hand of Reckoning: the target attacks you for 3 sec, and your threat goes above the highest
export function playerTaunt(t){ if(!t || t.dead) return; if(CO.coopMob(t)){ CO.tauntMe(t); } else { const others = Math.max(t.thPet || 0, ...Object.values(t.botTh || {}), 0), k = H.tankMult ? H.tankMult() : 1;
    t.thMe = Math.max(t.thMe || 0, (others * 1.1 + 40) / k); t.meTauntT = 3; t.tauntT = 0; t.botTauntT = 0; engage(t); }
  H.floatText(t, "Taunted", "#ffd36b"); ring(t.px, t.py, 30, "#ffd36b"); }
export function botDamageMob(m, amt, crit, school, b){ if(!m || m.dead) return; if(m.state === "return"){ H.floatText(m, "Evade", "#cfd8dc"); return; }
  m.hp -= amt; m.flash = 0.15; m.lastHit = H.now(); if(m.polyT > 0) m.polyT = 0;
  (m.botTh = m.botTh || {})[b.id] = (m.botTh[b.id] || 0) + amt * b.thr;
  H.floatText(m, crit ? amt + "!" : "" + amt, "#c8d0d8", crit); engage(m);
  if(m.hp <= 0) killMob(m); }
export function killMob(m){
  const ua = m.dots.find(d => d.key === "unstable" && d.left > 1);                       // Unstable Affliction jumps to the nearest enemy
  if(ua){ let best = null, bd = 12; for(const o of mobs){ if(o === m || o.dead || o.state === "return" || o.polyT > 0) continue; const d = Math.hypot(o.x - m.x, o.z - m.z); if(d < bd){ bd = d; best = o; } }
    if(best){ const left = ua.left; CO.asAttacker(ua.owner, () => dot(best, "unstable", ua.per * left, left, "shadow", true, true)); burst(best.px, best.py, "#9a5ae0", 12); } }
  m.hp = 0; m.dead = true; m.state = "dead"; m.deadT = 0; m.dots = []; m.slowT = m.rootT = m.stunT = m.fearT = m.polyT = 0;
  if(P.target === m){ P.auto = false; }
  m.thMe = m.thPet = 0; m.tauntT = 0; m.threat = null; m.botTh = null; m.botTauntT = 0; m.bStart = 0; m.botGo = false;
  const share = CO.killShare(m);                // in co-op everyone near shares the XP
  if(share > 0) killRewards(m, share);
  CO.makeLoot(m);                               // the loot stays on the corpse (in co-op: one shared pile, made by the host)
  if(m.dg && (m.elite || m.boss)) CO.dungeonLoot(m);   // a dungeon elite or boss: one piece of gear for the group to roll for
}
// what you get for a kill (share = how many players split the XP)
export function killRewards(m, share = 1){
  if(P.target === m){ P.auto = false; }
  const diff = m.lvl - C().level;
  H.log(`${m.name} defeated.`, "#d9e3e7");                                             // (the loot stays on the corpse: right-click it)
  burst(m.px, m.py, "#d9c49a", 10);
  if(m.elite) H.banner(`${m.name} has fallen!`, "");
  if(T("bloodthirst")) healP(P.maxHp * 0.15);
  if(diff > -5) gainXP((18 + m.lvl * 9) * (m.elite ? 4 : 1) * clamp(1 + diff * 0.1, 0.3, 1.5) / share);
  H.onKill(m.kind, m);
  H.refresh();
}
// ---------------------------------------------------------------- loot on the corpse: gold, items, bags and equipment
export function rollLoot(m){ const L = {gold: 0, items: {}, gear: []}, add = k => { L.items[k] = (L.items[k] || 0) + 1; };
  if(!BEASTS.has(m.kind)) L.gold = Math.max(1, Math.round((1 + m.lvl * 0.8) * (m.elite ? 6 : 1) * rand(0.7, 1.3)));
  for(const [it, ch] of (LOOT[m.kind] || [])) if(Math.random() < ch) add(it);
  if(m.elite && Math.random() < 0.7) add("potHp2");
  const bag = rollBag(m); if(bag) add(bag);
  // equipment: elites often, people sometimes, animals rarely (dungeon elites and bosses: see the group roll)
  const gearChance = m.dg && (m.elite || m.boss) ? 0 : m.elite ? 0.6 : BEASTS.has(m.kind) ? 0.02 : 0.08;
  if(Math.random() < gearChance) L.gear.push(makeGear({q: rollQuality(m.elite ? "elite" : "normal"), il: m.lvl, cls: Math.random() < 0.7 ? C().cls : null}));
  return L; }
export const lootEmpty = L => !L || (!L.gold && !Object.keys(L.items).length && !L.gear.length);
// does this piece of the loot fit in your bags?
export function lootFits(L, what){ if(what[0] === "item") return roomFor(what[1], L.items[what[1]] || 0) >= (L.items[what[1]] || 0); if(what[0] === "gear") return freeSlots() >= 1; return true; }
// loot arriving in your bags (from a corpse, or sent by the co-op host)
export function receiveLoot(g, from){
  if(g.gold){ C().gold = (C().gold || 0) + g.gold; H.log(`You loot ${g.gold} gold.`, "#e6bd5c"); }
  if(g.item){ const n = addItem(g.item, g.n); if(n) H.log(`You receive loot: [${ITEMS[g.item].name}]${n > 1 ? " ×" + n : ""}.`, "#d9e3e7"); }
  if(g.gear) gainGear(g.gear, "You receive loot");
  H.save(); H.refresh(); }
export function gainXP(n){
  if(C().level >= MAX_LVL) return;
  n = Math.round(n * (C().race === "human" ? 1.05 : 1)); C().xp += n; H.floatText(P, `+${n} XP`, "#b79bff");
  while(C().level < MAX_LVL && C().xp >= xpNeed(C().level)){ C().xp -= xpNeed(C().level); C().level++; levelUp(); }
  if(C().level >= MAX_LVL) C().xp = 0;
}
function levelUp(){
  recompute(true); ring(P.px, P.py, 70, "#ffd36b"); burst(P.px, P.py, "#ffd36b", 30);
  const canTrain = allBarIds().some(id => AB[id].lvl === C().level && !AB[id].talent && !C().learned.includes(id));
  const bits = []; if(C().level === 10) bits.push("Talents unlocked"); else if(C().level > 10) bits.push("+1 talent point"); if(canTrain) bits.push("New abilities available at your class trainer");
  H.banner(`Level ${C().level}`, bits.join(" · "));
  H.log(`You reached level ${C().level}.`, "#ffd36b");
  if(canTrain) H.log("New abilities are available from your class trainer.", "#9fd6e8");
  H.buildBar(); H.save();
}
export function dot(m, key, total, dur, school, raw, final){
  if(!m || m.dead || m.state === "return") return;
  if(!final){ if(!raw) total *= genMult(); total *= lvlPenalty(m); }
  if(!final && (C().cls === "warlock" || C().cls === "priest" || C().cls === "druid")){ P.myDots = (P.myDots || []).filter(o => !(o.m === m && o.key === key)); P.myDots.push({m, key, per: total / dur, left: dur}); }   // (Nightfall, Soul Siphon)
  if(CO.guestMob(m)){ P.combatT = 6; return CO.op("dot", m, [key, total, dur, school]); }
  m.dots = m.dots.filter(d => d.key !== key); m.dots.push({key, per: total / dur, left: dur, tick: 1, school, owner: CO.attacker()}); engage(m);
}
export function slow(m, pct, dur){ if(!m || m.dead) return; if(CO.guestMob(m)){ P.combatT = 6; return CO.op("slow", m, [pct, dur]); } engage(m); m.slowPct = Math.max(pct, m.slowT > 0 ? m.slowPct : 0); m.slowT = Math.max(m.slowT, dur); }
export function root(m, dur, freeze){ if(!m || m.dead || m.boss) return; if(CO.guestMob(m)){ P.combatT = 6; return CO.op("root", m, [dur, freeze ? 1 : 0]); } engage(m); m.rootT = Math.max(m.rootT, dur); if(freeze) m.freezeT = Math.max(m.freezeT || 0, dur); }   // freeze: frozen in place (Frost Ring); Shatter only counts frozen targets
export function stun(m, dur){ if(!m || m.dead) return; if(CO.guestMob(m)){ P.combatT = 6; return CO.op("stun", m, [dur]); } engage(m); m.stunT = Math.max(m.stunT, m.boss ? dur * 0.4 : dur); }
// Fear: the monster runs away in terror, first away from the caster, then in random directions (bosses are immune)
export function fear(m, dur, fx = P.x, fz = P.z){ if(!m || m.dead || m.boss) return; if(CO.guestMob(m)){ P.combatT = 6; return CO.op("fear", m, [dur, fx, fz]); }
  engage(m); m.fearT = Math.max(m.fearT || 0, dur); m.fearA = null; m.fearFrom = {x: fx, z: fz}; }
// Polymorph: the monster becomes a harmless sheep until the time runs out or it takes damage; each mage keeps one sheep at a time (bosses are immune)
export function polymorph(m, dur){ if(!m || m.dead || m.boss) return; if(CO.guestMob(m)){ P.combatT = 6; return CO.op("poly", m, [dur]); }
  const by = CO.attacker(); for(const o of mobs) if(o !== m && o.polyT > 0 && o.polyBy === by) o.polyT = 0;
  engage(m); m.polyT = dur; m.polyBy = by; m.fearT = 0; }
// everything within r pixels of (x, y) pixels that you can see from there
export function aoe(x, y, r, fn){ const cx = x / PXU, cz = y / PXU, rr = r / PXU, cy = height(cx, cz) + 1.2;
  mobs.filter(m => !m.dead && m.state !== "return" && Math.hypot(m.x - cx, m.z - cz) < rr + m.r && los(cx, cy, cz, m.x, height(m.x, m.z) + 1, m.z)).forEach(fn); }
export function buff(name, dur){ if(CO.cap()) return CO.cap().fx.push(["buff", name, dur]); P.buffs[name] = dur; }
export function shieldP(amt, dur){ if(HEALING) amt *= healMult(); if(CO.cap()) return CO.cap().fx.push(["shield", Math.round(amt * CO.cap().scale), dur]); P.shield = Math.max(P.shield || 0, amt); P.shieldT = dur; if(HEALING) CO.healThreat(amt, CO.myId()); }
export function healP(n){ if(HEALING) n *= healMult(); if(CO.cap()) return CO.cap().fx.push(["heal", Math.round(n * CO.cap().scale)]); n = Math.round(n); const before = P.hp; P.hp = Math.min(P.maxHp, P.hp + n); const got = Math.round(P.hp - before); if(got > 0){ H.floatText(P, "+" + got, "#7be08a"); if(HEALING) CO.healThreat(got, CO.myId()); } }
// a heal over time; bloom = an extra heal when it runs out (Lifebloom)
export function hot(key, total, dur, bloom = 0){ if(HEALING){ total *= healMult(); bloom *= healMult(); } if(CO.cap()) return CO.cap().fx.push(["hot", key, total * CO.cap().scale, dur, bloom * CO.cap().scale]); P.hots = P.hots.filter(h => h.key !== key); P.hots.push({key, per: total / dur, left: dur, tick: 1, bloom}); if(HEALING) CO.healThreat(total, CO.myId()); }
// combo points belong to one target (each enemy keeps its own) and last until it dies or resets
export function addCP(t){ if(t && t !== P.target) return; P.cp = Math.min(5, P.cp + 1); }
export function finisher(t){ const cp = P.cp; P.cp = 0; if(T("r_relentless")) addRes("energy", 20); if(cp > 0 && chance(0.2*T("r_ruth"))) P.cp = 1; return cp; }
export function clearCP(){ if(P.cpMap) P.cpMap.clear(); }
// warlock curses: only one per target (Curse of Agony or Curse of Weakness)
export function curse(m, key){ if(!m || m.dead) return; if(CO.guestMob(m)){ P.combatT = 6; return CO.op("curse", m, [key]); } engage(m);
  if(key === "weak"){ m.dots = m.dots.filter(d => d.key !== "agony"); m.weakT = 120; } else m.weakT = 0; }
// Drain Life and Death Coil: damage, and you are healed for what it dealt
export function drain(t, amt, ab, mult){ const r = hit(t, amt, "shadow", ab); if(r) healP(r.amt * mult); }
// shaman shocks share a cooldown
export function shockCd(){ const cd = 6 - 0.5*T("s_reverb"); for(const id of ["earthshock", "flameshock", "frostshock"]) P.cds[id] = cd; }
export function setForm(f){
  if(P.flying) return;
  if(P.casting) cancelCast(); if(P.mount) H.dismount();
  if(f !== "cat" && P.buffs.stealth && C().cls === "druid") breakStealth();           // Prowl ends when you leave Wolf Form
  P.form = f; clearCP(); P.auto = P.auto && f !== "leopard";
  if(f === "bear") P.rage = Math.max(P.rage, 10) + 3*T("r_furor");
  if(f === "cat") P.energy = 100;
  recompute(false);
  ring(P.px, P.py, 40, f === "bear" ? "#c89a68" : f === "cat" ? "#9cb0c0" : f === "leopard" ? "#ffd36b" : "#9cf07a");
  H.onForm(); H.buildBar();
}

// ---------------------------------------------------------------- the player taking damage
export function avoidChances(){
  const cls = C().cls, pb = (cls === "warrior" || cls === "paladin") ? 0.04 : cls === "rogue" ? 0.03 : cls === "hunter" || cls === "shaman" ? 0.02 : (cls === "druid" && P.form === "bear") ? 0.02 : 0;
  return {dodge: 0.04 + teff("dodge") + (P.form === "cat" ? 0.03 : 0) + (cls === "rogue" ? 0.02 : 0) + (P.buffs.evasion ? 0.5 : 0) + (C().race === "elf" ? 0.03 : 0) + attr("agi") / 4000, parry: pb > 0 ? pb + teff("parry") : 0};
}
const mobMiss = m => m ? clamp(0.05 + (C().level - m.lvl) * 0.01, 0.01, 0.1) : 0.05;
export function playerDamage(raw, src, kind = "melee"){
  if(P.dead || P.god || P.flying) return;                                       // (god mode: dev tools; nothing reaches you on a flight)
  if(P.sitting) standUp();
  if(P.buffs.bubble){ H.floatText(P, "Immune", "#fff2b0"); return; }
  breakStealth();                                                               // any damage ends Stealth, traps too
  if(kind === "melee" && src && !src.dead && P.buffs.lshield && P.lsCharges > 0 && !(P.lsCd > 0)){ P.lsCd = 5; hit(src, spow() * 0.6, "nature", "lshield"); burst(src.px, src.py, "#cfe8ff", 8); if(--P.lsCharges <= 0) delete P.buffs.lshield; }   // Lightning Shield
  if(kind === "melee" && src && !src.dead && P.buffs.thorns){ hit(src, spow() * 0.2, "nature", "thorns"); burst(src.px, src.py, "#9ab84a", 5); }   // Thorns
  if(kind !== "env"){ const av = avoidChances(), r = Math.random(), mm = mobMiss(src); let txt = null;   /* (dungeon traps can't be dodged) */
    if(r < mm) txt = "Miss"; else if(r < mm + av.dodge) txt = "Dodge"; else if(kind === "melee" && r < mm + av.dodge + av.parry) txt = "Parry";
    if(txt === "Dodge" && T("h_counter")) buff("counter", 5);                                   // Counterattack
    if(txt === "Parry"){ if(T("w_shield")) addRes("rage", 5*T("w_shield")); if(T("pal_redoubt")) healP(P.maxHp * 0.02*T("pal_redoubt")); }   // Shield Specialization, Redoubt
    if(txt){ H.floatText(P, txt, "#cfe0e6"); P.combatT = 6; if(src && (!P.target || P.target.dead) && !P.ftarget) P.target = src; return; } }
  if(src && src.lvl > C().level) raw *= 1 + 0.1 * (src.lvl - C().level);
  let amt = Math.max(1, Math.round(raw * rand(0.9, 1.1) * takenMult()));
  if(T("wl_soul") && pet && !pet.dead && kind !== "env"){ const sh = Math.round(amt * 0.2); amt -= sh; pet.hp -= sh; pet.flash = 0.15; if(pet.hp <= 0) petDied(); }   // Soul Link
  if(T("wl_backlash") && src && kind !== "env" && Math.random() < 0.03*T("wl_backlash") && !P.buffs.backlash){ buff("backlash", 8); H.log("Backlash: your next Shadow Bolt or Soul Fire is instant.", "#ffb347"); }
  if(src && kind !== "env"){                                                     // talents that react when you are hit
    if(T("w_craze") && chance(0.1)) hot("craze", P.maxHp * 0.03*T("w_craze"), 6);
    if(chance(0.03*T("d_owlkin"))) proc("owlkin", 15, "Owlkin Frenzy: your next Starfall is instant.", "#c8a8ff");
    if(chance(0.05*T("pal_reckon")) && P.cds.palstrike > 0){ delete P.cds.palstrike; H.log("Reckoning: Holy Strike is ready.", "#ffe37a"); } }
  if(P.shield > 0){ const ab = Math.min(P.shield, amt); P.shield -= ab; amt -= ab; if(ab > 0) H.floatText(P, "Absorbed", "#fff6d0"); }
  if(amt > 0){ P.hp -= amt; H.floatText(P, "-" + amt, "#ff6b5e");
    // spell pushback: each hit sets the cast back 0.5 sec, at most 3 times per cast
    const c = P.casting, pb = 0.5 * (1 - [0, 0.33, 0.66, 1][T("wl_conc")]);   // (Fel Concentration: less pushback)
    if(c && c.channel && pb > 0) c.el += pb * 2;                                    // a channel loses 1 sec of its time
    else if(c && c.kind !== "gather" && (c.pushes || 0) < 3 && pb > 0){ c.pushes = (c.pushes || 0) + 1; c.el = Math.max(0, c.el - pb); } }
  P.combatT = 6;
  if(resType() === "rage") addRes("rage", 2 + amt / P.maxHp * 60);
  if(src && (!P.target || P.target.dead) && !P.ftarget) P.target = src;
  if(P.hp <= 0 && P.buffs.guardian){ delete P.buffs.guardian; P.hp = Math.round(P.maxHp * 0.4); H.floatText(P, "Guardian Spirit", "#fff2b0", true); burst(P.px, P.py, "#fff2b0", 20); }   // Guardian Spirit
  if(P.hp <= 0){ P.hp = 0; die(); }
}
function die(){
  if(P.mount) H.dismount();
  P.dead = true; P.casting = null; P.pose = null; P.auto = false; P.dash = null; P.leap = null; P.dest = null; P.hots = []; P.sitting = false;
  petLost();                                                                    // your pet or demon goes with you; call it again once you are back
  if(P.form) { P.form = null; recompute(false); H.onForm(); H.buildBar(); }
  for(const m of mobs) if(m.state === "chase") m.state = "return";
  H.onDeath();
}

// ---------------------------------------------------------------- using abilities
export function nearestEnemy(range){ let best = null, bd = range; for(const m of mobs){ if(m.dead || m.state === "return") continue; const d = distU(P, m) - m.r; if(d < bd && sees(P, m)){ bd = d; best = m; } } return best; }
const rangePx = t => (distU(P, t) - t.r) * PXU;
export function tryUse(id, at){
  if(!id) return;
  const a = AB[id]; if(!a || !C().learned.includes(id) || (P.dead && !a.whileDead)) return;
  if(P.flying) return H.err("You cannot do that while flying");
  if(P.casting){ if(P.casting.kind === "gather" || P.casting.kind === "mount") cancelCast(); else return; }
  if(P.mount) H.dismount();                                                     // using an ability gets you off your mount
  if(P.sitting) standUp();
  if(P.form === "leopard" && !a.form && !a.racial) return H.err("You cannot attack or cast spells in Travel Form");
  if(C().cls === "druid"){ if(a.res === "rage" && P.form !== "bear") return H.err("Requires Bear Form"); if(a.res === "energy" && P.form !== "cat") return H.err("Requires Wolf Form");
    if(P.form && !a.form && !a.res && !a.racial && !a.anyForm) return H.err("Return to your normal form first"); }
  if(!a.offGcd && P.gcd > 0) return;
  if((P.cds[id] || 0) > 0) return H.err("Not ready yet");
  if(P.wandOn && id !== "wand"){ P.wandOn = false; P.auto = false; }                       // using another ability stops the wand
  let t = null;
  if(a.tgt === "enemy"){
    t = P.target;
    if(!t || t.dead || t.state === "return"){ t = nearestEnemy((a.range + 60) / PXU); if(!t) return H.err("You have no target"); P.target = t; }
    const d = rangePx(t);
    if(d > a.range) return H.err("Too far away");
    if(!sees(P, t)) return H.err("Target not in line of sight");
    if(a.minRange && d < a.minRange) return H.err("Too close");
  }
  if(a.check){ const c = a.check(t); if(c !== true) return H.err(c); }
  { const fr = CO.friendRange(id); if(fr) return H.err(fr); }
  const type = a.res || resType(), cost = costOf(id);
  if(P[type] < cost) return H.err(`Not enough ${RES_NAME[type].toLowerCase()}`);
  // area spells you place yourself: choose the spot first (the game shows a circle under the mouse), then they are cast there
  if(a.tgt === "ground"){ if(!at) return H.startAim(id);
    if(Math.hypot(at.x - P.x, at.z - P.z) * PXU > a.range) return H.err("Too far away");
    t = withPx({x: at.x, z: at.z, ground: true}); }
  // channeled spells (Drain Life): the cost is paid up front, then the spell works every second while you stand still
  if(a.channel){ P[type] -= cost; if(!a.offGcd) P.gcd = 1.0; if(a.cd) P.cds[id] = cdOf(id);
    P.casting = {id, t, total: a.channel, el: 0, tick: 0, label: a.name, channel: true}; P.dest = null; P.path = null; if(t){ faceTo(t); P.combatT = 6; P.target = t; engage(t); } return; }
  const ct = castTime(id);
  if(!a.offGcd) P.gcd = 1.0;
  if(ct > 0){ P.casting = {id, t, total: ct, el: 0, label: a.name}; P.dest = null; P.path = null; if(t) faceTo(t); }
  else { P[type] -= cost; finishAbility(id, t); }
}
// Stealth ends: its cooldown starts now
export function breakStealth(){ if(!P.buffs.stealth) return; delete P.buffs.stealth; const id = C().cls === "druid" ? "prowl" : "stealth"; if(AB[id]) P.cds[id] = Math.max(P.cds[id] || 0, AB[id].cd); }
function faceTo(t){ P.rot = Math.atan2(t.x - P.x, t.z - P.z); }
function finishAbility(id, t){ if(id !== "meld") delete P.buffs.meld; const stealthy = P.buffs.stealth;
  const a = AB[id];
  if(a.cd && id !== "stealth" && id !== "prowl") P.cds[id] = cdOf(id);                            // (Stealth's cooldown starts when it ends)
  useProcs(id);
  HEALING = HEAL_AB.has(id);
  CUR_AB = id;
  try{ const ft = CO.friendTarget(id), pt = petHealTarget(id); if(ft) CO.castOn(ft, a, t); else if(pt) castOnPet(a, t); else a.run(t); } finally{ HEALING = false; CUR_AB = null; }   // a heal on a selected friend (or your pet) goes to them
  if(stealthy && id !== "stealth" && id !== "prowl" && id !== "vanish" && !a.racial && !a.keepStealth) breakStealth();          // acting breaks Stealth
  if(!a.form && !P.form){ const melee = a.tgt === "enemy" && a.range <= 70; P.attackAnim = 1; P.attackKind = melee ? "melee" : (C().cls === "hunter" && a.tgt === "enemy") ? "bow" : "cast"; }
  else if(P.form) P.attackAnim = 1;
  // a monster notices a melee attack at once; a spell or arrow from range only when it lands
  if(t && t.ground) faceTo(t);                                                  // (an area spell placed on the ground)
  else if(t){ faceTo(t); P.combatT = 6; if(P.target !== t) P.target = t; if(a.tgt === "enemy" && t.state === "idle" && a.range <= 70) engage(t); }
  // shots and weapon attacks (not spells) also start auto-attack
  if(t && a.tgt === "enemy" && (C().cls === "hunter" || a.school === "phys" || a.range <= 70 || a.res === "rage" || a.res === "energy")) P.auto = true;
}
export function cancelCast(why){ if(!P.casting) return; if(why) H.err(why); if(P.casting.kind !== "gather") P.gcd = 0; P.casting = null; }   // a cancelled cast frees the global cooldown
function completeCast(){
  const c = P.casting; P.casting = null; P.castDone = {label: c.label, t: 0.3};
  const a = AB[c.id], t = c.t;
  if(a.tgt === "enemy"){ if(!t || t.dead) return; if(rangePx(t) > a.range + 40) return H.err("Too far away"); if(!sees(P, t)) return H.err("Target not in line of sight"); if(a.minRange && rangePx(t) < a.minRange) return H.err("Too close"); }
  const type = a.res || resType(), cost = costOf(c.id);
  if(P[type] < cost) return H.err(`Not enough ${RES_NAME[type].toLowerCase()}`);
  P[type] -= cost; finishAbility(c.id, t);
}

// ---------------------------------------------------------------- auto-attack
// the wand (Shoot): fires again and again like an auto attack, until you move, cast a spell or use Shoot again
const WAND_SCHOOL = {mage: "arcane", priest: "holy", warlock: "shadow"};
export function wandToggle(){ if(P.wandOn && P.auto){ P.wandOn = false; P.auto = false; return; } P.wandOn = true; P.auto = true; P.autoT = Math.min(P.autoT, 0.2); }
const hasWand = () => C().eq && C().eq.ranged && C().eq.ranged.wt === "wand";
export function autoInfo(){
  if(P.wandOn && hasWand() && !P.form) return {range: 690, spd: 1.5, ranged: true, wand: true, school: WAND_SCHOOL[C().cls] || "arcane", base: () => spow() * 0.45};
  if(P.form === "bear") return {range: 55, spd: 2.0, mult: 1.0, rage: 8};
  if(P.form === "cat") return {range: 52, spd: 1.1, mult: 0.55};
  const cls = C().cls;
  if(cls === "warrior") return {range: 52, spd: 2.2, mult: 1.0, rage: 9};
  if(cls === "hunter") return {range: 400, minRange: HUNTER_MIN, spd: 2.0, mult: 0.85, ranged: true};
  if(cls === "paladin") return {range: 52, spd: 2.4, mult: 1.0};
  if(cls === "rogue") return {range: 52, spd: 1.6 / (P.buffs.slice ? 1.3 : 1), mult: 0.7, off: C().eq && C().eq.offhand ? 0.5 * (1 + 0.1*T("r_dual")) : 0};
  if(cls === "shaman") return {range: 52, spd: 2.4, mult: 0.9};
  return {range: 52, spd: 2.4, mult: 0.6};
}
function autoAttack(dt){
  const ai = autoInfo(); P.autoT = Math.max(0, P.autoT - dt);
  const t = P.target;
  if(ai.off){ P.offT = Math.max(0, (P.offT || 0) - dt);                                       // rogues: a second weapon in the off hand
    if(P.auto && t && !t.dead && t.state !== "return" && !P.casting && P.offT <= 0 && P.autoT > 0 && rangePx(t) <= ai.range && sees(P, t)){ P.offT = ai.spd; P.attackAnim = 1; P.attackKind = "melee"; hit(t, pow() * ai.mult * ai.off, "phys", "auto"); if(chance(0.2) && T("r_potency")) addRes("energy", 5*T("r_potency")); } }
  if(!P.auto || !t || t.dead || t.state === "return" || P.form === "leopard" || P.casting || P.dash || P.autoT > 0) return;
  const d = rangePx(t); if(d > ai.range) return;
  if(!sees(P, t)) return;
  const close = !!(ai.minRange && d < ai.minRange), mel = close && d <= 52;   // too close to shoot: within melee reach hunters strike with a knife (weaker than the bow), a little further out they can't do either
  if(close && !mel) return;
  if(ai.wand){ P.autoT = ai.spd; P.attackAnim = 1; P.attackKind = "cast"; faceTo(t); const col = SCHOOL_COLOR[ai.school] || "#d38cff";
    proj(t, col, 3, () => hit(t, ai.base(), ai.school, "auto"), "orb"); P.combatT = 6; breakStealth(); return; }
  P.autoT = ai.spd * (P.flurryN > 0 && P.buffs.flurry ? 1 - P.flurryK : 1) * (ai.ranged && P.buffs.rapidfire ? 1 / 1.4 : 1); if(P.flurryN > 0) P.flurryN--;   // Flurry, Rapid Fire
  P.attackAnim = 1; P.attackKind = ai.ranged && !mel ? "bow" : "melee"; faceTo(t);
  if(mel) hit(t, pow() * 0.5, "phys", "auto");
  else if(ai.ranged) proj(t, "#e9e2c8", 3, () => hit(t, pow() * ai.mult, "phys", "auto"), "arrow");
  else { hit(t, pow() * ai.mult, "phys", "auto"); if(ai.rage) addRes("rage", ai.rage); }
  P.combatT = 6; breakStealth();
  if(ai.off) P.offT = Math.min(P.offT || 0, ai.spd * 0.5);          // the off-hand swings between main-hand swings
}
export const inMeleeOrRange = t => rangePx(t) <= autoInfo().range;

// ---------------------------------------------------------------- per-frame updates
export function updPlayer(dt, moving){
  P.attackAnim = Math.max(0, P.attackAnim - dt * 3);
  if(P.castDone){ P.castDone.t -= dt; if(P.castDone.t <= 0) P.castDone = null; }
  if(P.dead) return;
  P.gcd = Math.max(0, P.gcd - dt); P.potCd = Math.max(0, (P.potCd || 0) - dt); P.lsCd = Math.max(0, (P.lsCd || 0) - dt);
  for(const k in P.cds){ P.cds[k] -= dt; if(P.cds[k] <= 0) delete P.cds[k]; }
  for(const k in P.buffs){ P.buffs[k] -= dt; if(P.buffs[k] <= 0){ delete P.buffs[k]; if(k === "laststand") recompute(false); } }
  if(P.buffs.manatide) addRes("mana", P.maxMana * 0.025 * dt);                    // Mana Tide: 30% over 12 sec
  if(P.sickOn && !P.buffs.ressick){ P.sickOn = false; recompute(false); H.log("Resurrection Sickness has faded.", "#7be08a"); }
  if(P.shield > 0){ P.shieldT -= dt; if(P.shieldT <= 0) P.shield = 0; }
  if(P.casting && moving) cancelCast("Interrupted – you moved");
  if(P.wandOn && moving){ P.wandOn = false; P.auto = false; }                              // moving stops the wand
  if(P.buffs.meld && (moving || P.auto || P.casting || P.dash)) delete P.buffs.meld;      // Shadowmeld ends when you move or act
  if(P.casting){ const a = AB[P.casting.id], t = P.casting.t; if(a && a.minRange && t && !t.dead && rangePx(t) < a.minRange) cancelCast("Too close"); }
  if(P.casting && P.casting.id && P.casting.t && P.casting.t.dead && AB[P.casting.id] && AB[P.casting.id].tgt === "enemy") cancelCast();   // the target died: the spell stops at once (heals go on)
  if(P.casting && (P.casting.kind === "gather" || P.casting.kind === "mount") && P.combatT > 0){ const k = P.casting.kind; P.casting = null; H.err(k === "mount" ? "You cannot mount in combat" : "You cannot pick that up in combat"); }
  if(P.casting && P.casting.channel){ const c = P.casting, a = AB[c.id], t = c.t; c.el += dt; c.tick += dt;     // a channel: works once a second
    if(t && rangePx(t) > a.range + 40) cancelCast("Too far away"); else if(t && !sees(P, t)) cancelCast("Target not in line of sight");
    else { while(c.tick >= 1 && P.casting === c){ c.tick -= 1; HEALING = HEAL_AB.has(c.id); let r; try{ r = a.tick(t); } finally{ HEALING = false; } if(r === false){ cancelCast(); break; } } if(P.casting === c && c.el >= c.total){ P.casting = null; P.castDone = {label: c.label, t: 0.3}; } } }
  else if(P.casting){ P.casting.el += dt; if(P.casting.el >= P.casting.total){ const c = P.casting;
    if(c.kind === "gather" || c.kind === "mount"){ P.casting = null; P.castDone = {label: c.label, t: 0.3}; if(c.kind === "gather") H.finishGather(c.node); else H.finishMount(c.mount); } else completeCast(); } }
  P.pose = P.mount ? "sit" : P.casting ? (P.casting.kind === "gather" || P.casting.kind === "mount" ? "cast" : C().cls === "hunter" ? "bow" : "cast") : null;
  autoAttack(dt);
  if(P.combatT > 0 && !mobs.some(m => m.state === "chase" && !m.dead && (CO.targetsMe(m) || CO.onList(m)))) P.combatT = Math.min(P.combatT, 0.25);   // (on a monster's threat list: still in the fight)   // nothing is after you: combat ends
  P.combatT -= dt; const inC = P.combatT > 0, rg = C().race === "undead" ? 1.5 : 1;
  if(P.sitting && (moving || P.casting || P.auto || P.dash || P.leap || inC)) standUp();
  if(P.sitting && P.hp >= P.maxHp && P.mana >= P.maxMana && !P.sitFull){ P.sitFull = true; H.log("You are fully rested.", "#7be08a"); }
  // health and mana come in a tick every 3 sec: out of combat slowly (about 1.5 min from empty to full); sitting down (Rest) fills you up in about 15 sec
  const sit = P.sitting, REGEN_TICK = 3, tick = (P.regenT = (P.regenT || 0) + dt) >= REGEN_TICK;
  if(tick){ P.regenT -= REGEN_TICK;
    P.mana = Math.min(P.maxMana, P.mana + P.maxMana * (inC ? 0.005 * (1 + 0.5*T("m_medit") + 0.2*T("d_intensity") + teff("regen")) : (sit ? 0.07 : 0.012) * rg) * REGEN_TICK);   // in combat: 1.5% per tick (more with Arcane Meditation / Intensity)
    if(!inC && (P.combatT < -1 || sit)) P.hp = Math.min(P.maxHp, P.hp + P.maxHp * (sit ? 0.07 : 0.01) * rg * REGEN_TICK); }
  P.focus = Math.min(100, P.focus + (inC ? 4 : 9) * dt);
  P.energy = Math.min(100, P.energy + 12 * (P.buffs.adren ? 2 : 1) * dt);
  if(P.cpMap && P.cpMap.size) for(const m of P.cpMap.keys()) if(!m || m.dead || m.state !== "chase") P.cpMap.delete(m);   // combo points stay on their target until it dies or resets
  updTotems(dt);
  if(!inC) P.rage = Math.max(0, P.rage - 3 * dt);
  for(const h of P.hots){ h.tick -= dt; if(h.tick <= 0){ h.tick += 1; h.left -= 1; healP(h.per); if(h.left <= 0 && h.bloom){ healP(h.bloom); burst(P.px, P.py, "#d8f08a", 14); h.bloom = 0; } } }
  // your damage over time ticking on enemies (once a second): Nightfall and Soul Siphon
  if(P.myDots && P.myDots.length && (P.myDotT = (P.myDotT || 0) + dt) >= 1){ P.myDotT -= 1;
    P.myDots = P.myDots.filter(o => (o.left -= 1) >= 0 && !o.m.dead && o.m.dots.some(d => d.key === o.key));
    for(const o of P.myDots){
      if(T("wl_night") && (o.key === "corruption" || o.key === "agony") && !P.buffs.nightfall && Math.random() < 0.04){ buff("nightfall", 15); H.log("Nightfall: your next Shadow Bolt is instant.", "#b79bff"); }
      if(T("wl_siphon")) healP(o.per * 0.05 * T("wl_siphon"));
      if(o.key === "moonfire" && T("b_shooting") && Math.random() < 0.04*T("b_shooting")) proc("shooting", 15, "Shooting Stars: your next Starfall is instant.", "#e6b3ff");
      if(o.key === "swp" && T("p_affinity")) addRes("mana", P.maxMana * 0.003 * T("p_affinity")); } }                 // Shadow Affinity
  P.hots = P.hots.filter(h => h.left > 0);
}
// damage over time, slows, roots and stuns on a monster; returns false while it is stunned
export function updMobStatus(m, dt){
  for(const d of m.dots){ d.tick -= dt; if(d.tick <= 0){ d.tick += 1; d.left -= 1; CO.asAttacker(d.owner, () => damageMob(m, Math.max(1, Math.round(d.per)), false, d.school)); if(m.dead) return false; } }
  m.dots = m.dots.filter(d => d.left > 0);
  m.botTauntT = Math.max(0, (m.botTauntT || 0) - dt); m.meTauntT = Math.max(0, (m.meTauntT || 0) - dt); m.slowT = Math.max(0, m.slowT - dt); m.rootT = Math.max(0, m.rootT - dt); m.freezeT = Math.max(0, (m.freezeT || 0) - dt); m.stunT = Math.max(0, m.stunT - dt); m.tauntT = Math.max(0, (m.tauntT || 0) - dt); m.weakT = Math.max(0, (m.weakT || 0) - dt);
  m.fearT = Math.max(0, (m.fearT || 0) - dt); m.polyT = Math.max(0, (m.polyT || 0) - dt);
  return m.stunT <= 0;
}

// ---------------------------------------------------------------- 3D effects: projectiles, rings, bursts, slashes, ground zones
const fx = [], zones = [];
const glow = new Map(); const gmat = c => { if(!glow.has(c)) glow.set(c, new THREE.MeshBasicMaterial({color: new THREE.Color(c), transparent: true})); return glow.get(c); };
const sphereGeo = new THREE.SphereGeometry(1, 8, 6), arrowGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.9, 4), cubeGeo = new THREE.BoxGeometry(1, 1, 1);
arrowGeo.rotateX(Math.PI / 2);
export function proj(t, color, size, onHit, kind, sp, from){
  const arrow = kind === "arrow", m = new THREE.Mesh(arrow ? arrowGeo : sphereGeo, gmat(color));
  if(!arrow) m.scale.setScalar(0.08 + size * 0.03);
  if(from) m.position.set(from.x, height(from.x, from.z) + (from.y || 1.2), from.z);                  // (from a pet or a totem)
  else m.position.set(P.x + Math.sin(P.rot) * 0.4, height(P.x, P.z) + 1.4, P.z + Math.cos(P.rot) * 0.4); scene.add(m);
  fx.push({kind: "proj", m, t, onHit, sp: (sp || (arrow ? 680 : 540)) / PXU, arrow});
  if(CO.isMe() && t && t.nid != null) CO.sendVfx({k: "p", n: t.nid, c: color, s: size, a: arrow ? 1 : 0, ...(from ? {ox: +from.x.toFixed(2), oz: +from.z.toFixed(2)} : {})});   // friends see it fly
}
// what a friend cast: only the picture
export function vfxProj(x, z, t, color, size, arrow){ const m = new THREE.Mesh(arrow ? arrowGeo : sphereGeo, gmat(color)); if(!arrow) m.scale.setScalar(0.08 + size * 0.03);
  m.position.set(x, height(x, z) + 1.4, z); scene.add(m); fx.push({kind: "proj", m, t, onHit: () => {}, sp: (arrow ? 680 : 540) / PXU, arrow}); }
export function vfxRing(x, z, r, color){ ringAt(x * PXU, z * PXU, r, color, true); }
export function vfxZone(x, z, r, dur, color){ const g = new THREE.CircleGeometry(r / PXU, 32); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, gmat(color).clone()); m.material.opacity = 0.22; m.material.depthWrite = false;
  m.position.set(x, height(x, z) + 0.12, z); scene.add(m); zones.push({x: x * PXU, y: z * PXU, r, left: dur, tick: 1e9, m, visual: true}); }
export function ring(x, y, r, color){ ringAt(x, y, r, color, false); }
function ringAt(x, y, r, color, remote){
  if(!remote && CO.isMe()) CO.sendVfx({k: "r", x: +(x / PXU).toFixed(2), z: +(y / PXU).toFixed(2), r, c: color});
  const g = new THREE.RingGeometry(0.85, 1, 40); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, gmat(color).clone()); m.material.side = THREE.DoubleSide; m.material.depthWrite = false;
  const cx = x / PXU, cz = y / PXU; m.position.set(cx, height(cx, cz) + 0.15, cz); scene.add(m);
  fx.push({kind: "ring", m, r: Math.max(0.5, r / PXU), life: 0.45, max: 0.45});
}
export function burst(x, y, color, n){
  const cx = x / PXU, cz = y / PXU, by = height(cx, cz) + 1;
  for(let i = 0; i < Math.min(n, 30); i++){ const m = new THREE.Mesh(cubeGeo, gmat(color)); m.scale.setScalar(0.1); m.position.set(cx, by, cz); scene.add(m);
    const a = Math.random() * 6.28, s = rand(1.5, 4); fx.push({kind: "spark", m, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rand(1, 4), life: 0.55, max: 0.55}); }
}
export function slash(t){
  if(!t) return; const g = new THREE.RingGeometry(0.9, 1.15, 16, 1, -1, 2); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, gmat("#ffffff").clone()); m.material.side = THREE.DoubleSide; m.material.depthWrite = false;
  m.position.set(t.x, height(t.x, t.z) + 1.0, t.z); m.rotation.y = P.rot + Math.PI / 2; scene.add(m);
  fx.push({kind: "slash", m, life: 0.22, max: 0.22});
}
export function zone(x, y, r, dur, dmg, school, ab, slows){
  const cx = x / PXU, cz = y / PXU, rr = r / PXU, g = new THREE.CircleGeometry(rr, 32); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, gmat(SCHOOL_COLOR[school] || "#fff").clone()); m.material.opacity = 0.22; m.material.depthWrite = false;
  m.position.set(cx, height(cx, cz) + 0.12, cz); scene.add(m);
  zones.push({x, y, r, left: dur, tick: 0.4, dmg, school, ab, slows, m});
  if(CO.isMe()) CO.sendVfx({k: "z", x: +cx.toFixed(2), z: +cz.toFixed(2), r, d: dur, c: SCHOOL_COLOR[school] || "#fff"});
}
function kill(o){ scene.remove(o.m); if(o.kind === "ring" || o.kind === "slash"){ o.m.geometry.dispose(); o.m.material.dispose(); } o.done = true; }
// while someone channels: a beam to whoever the spell works on (Drain Life, Health Funnel, Mend Pet), or a glowing circle on the ground where an area heal works.
// Drawn for you and for your friends in co-op (they send what they channel with their state).
const CH = new Map(), beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); let chT = 0;
beamGeo.translate(0, 0.5, 0); beamGeo.rotateX(Math.PI / 2);
// what you channel, for your friends: the spell and who it works on (a monster's number, or "p" for your pet)
export function myChannel(){ const c = P.casting && P.casting.channel ? P.casting : null, a = c && AB[c.id]; if(!a) return null;
  if(a.area) return {id: c.id}; if(a.tgt === "enemy" && c.t && c.t.nid != null) return {id: c.id, n: c.t.nid}; if((c.id === "mendpet" || c.id === "healthfunnel") && pet && !pet.dead) return {id: c.id, n: "p"}; return null; }
function chanFor(key, from, a, to, dt){
  let F = CH.get(key); if(!F) CH.set(key, F = {beam: null, area: null, spark: 0, seen: 0}); F.seen = chT;
  const col = SCHOOL_COLOR[a.school] || "#fff";
  if(to && !to.dead && !a.area){
    if(!F.beam || F.beam.userData.col !== col){ if(F.beam){ scene.remove(F.beam); F.beam.traverse(o => o.material && o.material.dispose()); }
      const g = new THREE.Group(), mk = (r, op) => { const m = new THREE.Mesh(beamGeo, gmat(col).clone()); m.material.opacity = op; m.material.depthWrite = false; m.material.side = THREE.DoubleSide; m.scale.set(r, r, 1); g.add(m); return m; };
      g.userData = {col, core: mk(0.035, 0.95), halo: mk(0.12, 0.3), orbs: [0, 1, 2, 3].map(() => { const o = new THREE.Mesh(sphereGeo, gmat(col)); o.scale.setScalar(0.09); g.add(o); return o; })}; F.beam = g; scene.add(g); }
    const g = F.beam, U = g.userData, ax = from.x + Math.sin(from.rot) * 0.4, az = from.z + Math.cos(from.rot) * 0.4, ay = height(from.x, from.z) + 1.35, bx = to.x, bz = to.z, by = height(bx, bz) + Math.max(0.7, ((to.mesh && to.mesh.userData.height) || 1.6) * 0.6);
    const L = Math.hypot(bx - ax, by - ay, bz - az); g.position.set(ax, ay, az); g.lookAt(bx, by, bz); U.core.scale.z = U.halo.scale.z = L;
    const pulse = 1 + Math.sin(chT * 9) * 0.25; U.halo.scale.x = U.halo.scale.y = 0.12 * pulse; g.visible = true;
    const back = a.tgt === "enemy";                                                  // life flows from the enemy to the caster; to the pet otherwise
    U.orbs.forEach((o, i) => { let f = (chT * 0.9 + i / 4) % 1; if(back) f = 1 - f; o.position.set(Math.sin(chT * 7 + i * 2) * 0.06, Math.cos(chT * 6 + i) * 0.06, f * L); }); }
  else if(F.beam) F.beam.visible = false;
  if(a.area){ const r = a.area / PXU;
    if(!F.area || F.area.userData.col !== col){ if(F.area){ scene.remove(F.area); F.area.traverse(o => o.material && o.material.dispose()); }
      const g = new THREE.Group(), disc = new THREE.RingGeometry(0.001, 1, 48, 8), edge = new THREE.RingGeometry(0.94, 1, 48, 1); disc.rotateX(-Math.PI / 2); edge.rotateX(-Math.PI / 2);
      const dm = new THREE.Mesh(disc, gmat(col).clone()), em = new THREE.Mesh(edge, gmat(col).clone()); for(const m of [dm, em]){ m.material.depthWrite = false; m.material.side = THREE.DoubleSide; g.add(m); }
      g.userData = {col, dm, em}; F.area = g; scene.add(g); }
    const g = F.area, y0 = height(from.x, from.z), at = from.x.toFixed(2) + "," + from.z.toFixed(2); g.visible = true; g.position.set(from.x, y0, from.z); g.scale.set(r, 1, r);
    if(g.userData.at !== at){ g.userData.at = at;                                   // follow the ground under the circle
      for(const m of [g.userData.dm, g.userData.em]){ const pa = m.geometry.attributes.position; for(let k = 0; k < pa.count; k++) pa.setY(k, height(from.x + pa.getX(k) * r, from.z + pa.getZ(k) * r) - y0 + 0.16); pa.needsUpdate = true; } }
    g.userData.dm.material.opacity = 0.14 + Math.sin(chT * 3) * 0.05; g.userData.em.material.opacity = 0.55 + Math.sin(chT * 3) * 0.2;
    if((F.spark -= dt) <= 0){ F.spark = 0.25; const an = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r * 0.9; burst((from.x + Math.cos(an) * d) * PXU, (from.z + Math.sin(an) * d) * PXU, col, 2); } }
  else if(F.area) F.area.visible = false;
}
function chanFx(dt){ chT += dt;
  const c = P.casting && P.casting.channel ? P.casting : null, a = c && AB[c.id];
  if(a) chanFor("me", P, a, a.tgt === "enemy" ? c.t : (c.id === "mendpet" || c.id === "healthfunnel") ? pet : null, dt);
  for(const r of Object.values(CO.COOP.remotes)){ const ch = r.ch, ra = ch && AB[ch.id]; if(!ra || r.dead || !CO.sameRegion(r, P)) continue;
    chanFor(r.id, r, ra, ch.n === "p" ? r.petObj : ch.n != null ? mobs[ch.n] : null, dt); }
  for(const F of CH.values()) if(F.seen !== chT){ if(F.beam) F.beam.visible = false; if(F.area) F.area.visible = false; }   // nobody channels it any more
}
export function updFx(dt){
  chanFx(dt);
  for(const o of fx){
    if(o.kind === "proj"){ const t = o.t, tx = t.x, tz = t.z, ty = height(tx, tz) + 1;
      const dx = tx - o.m.position.x, dy = ty - o.m.position.y, dz = tz - o.m.position.z, d = Math.hypot(dx, dy, dz);
      if(t.dead || d < o.sp * dt + 0.3){ if(!t.dead) o.onHit(); kill(o); continue; }
      o.m.position.x += dx / d * o.sp * dt; o.m.position.y += dy / d * o.sp * dt; o.m.position.z += dz / d * o.sp * dt;
      if(o.arrow) o.m.lookAt(tx, ty, tz); continue; }
    o.life -= dt; const k = 1 - o.life / o.max;
    if(o.kind === "ring"){ o.m.scale.setScalar(0.3 + (o.r - 0.3) * Math.min(1, k * 1.6)); o.m.material.opacity = 1 - k; }
    if(o.kind === "spark"){ o.vy -= 9 * dt; o.m.position.x += o.vx * dt; o.m.position.y += o.vy * dt; o.m.position.z += o.vz * dt; o.m.scale.setScalar(0.1 * (1 - k) + 0.02); }
    if(o.kind === "slash"){ o.m.material.opacity = 1 - k; o.m.scale.setScalar(1 + k * 0.4); }
    if(o.life <= 0) kill(o);
  }
  for(let i = fx.length - 1; i >= 0; i--) if(fx[i].done) fx.splice(i, 1);
  for(const z of zones){ z.left -= dt; z.tick -= dt;
    if(z.tick <= 0 && !z.visual){ z.tick += 1; aoe(z.x, z.y, z.r, m => { hit(m, z.dmg, z.school, z.ab); if(z.slows) slow(m, z.slows === true ? 0.5 : z.slows, 2); }); }
    z.m.material.opacity = 0.22 * Math.min(1, z.left * 2) + Math.sin(H.now() * 6) * 0.03;
    if(z.left <= 0){ scene.remove(z.m); z.m.geometry.dispose(); z.m.material.dispose(); } }
  for(let i = zones.length - 1; i >= 0; i--) if(zones[i].left <= 0) zones.splice(i, 1);
}
export function clearFx(){ for(const o of fx) kill(o); fx.length = 0; for(const z of zones){ scene.remove(z.m); } zones.length = 0; }

// ---------------------------------------------------------------- talents
// points spent in one specialization tree; a talent's tier opens when enough points are in ITS tree
export const treePoints = tree => TALENTS[C().cls].filter(t => t.tree === tree).reduce((a, t) => a + rank(t.id), 0);
export function canLearnTalent(t){ const r = rank(t.id), left = talentPoints() - talentsSpent(); return C().level >= 10 && left > 0 && r < t.max && treePoints(t.tree) >= TIER_NEED[t.tier] && reqMet(t); }
// a talent under an arrow needs the one above it at full rank first
export function reqMet(t){ if(!t.req) return true; const q = TALENTS[C().cls].find(x => x.id === t.req); return !q || rank(q.id) >= q.max; }
// talents were redesigned into specializations: older characters get their points back once
export function migrateTalents(){ const c = C(), v = TALENT_CLASS_VER[c.cls] || TALENT_VERSION; if(c.talVer === v) return false; const had = talentsSpent(); c.talents = {}; if(c.learned) dropTalentAbilities(); c.talVer = v; return had > 0; }
export {TREES};
export function learnTalent(id){ const t = TALENTS[C().cls].find(x => x.id === id); if(!t || !canLearnTalent(t)) return;
  C().talents[id] = rank(id) + 1; if(t.grants && !C().learned.includes(t.grants)){ C().learned.push(t.grants); H.log(`You have learned ${AB[t.grants].name}.`, "#9fd6e8"); H.buildBar(); } recompute(false); H.log(`Talent: ${t.name} ${C().talents[id]}/${t.max}`, "#e6bd5c"); H.save(); H.refresh(); }
const dropTalentAbilities = () => { C().learned = C().learned.filter(id => !AB[id] || !AB[id].talent); };
export function resetTalents(){ if(!talentsSpent()) return; C().talents = {}; dropTalentAbilities(); H.buildBar(); recompute(false); burst(P.px, P.py, "#ffd36b", 16); H.log("Your talents have been reset.", "#e6bd5c"); H.save(); H.refresh(); }

// ---------------------------------------------------------------- bag, gear, gold and potions
// ---------------------------------------------------------------- inventory: a 16-slot backpack plus up to four bags; items stack up to 20 (bags don't stack)
export const bagsOf = () => C().bags || (C().bags = Array(BAG_SLOTS).fill(null));
export const capacity = () => BACKPACK + bagsOf().reduce((a, k) => a + (k && ITEMS[k] ? ITEMS[k].slots : 0), 0);
const stacksOf = (k, n) => n > 0 ? Math.ceil(n / stackMax(k)) : 0;
export const slotsUsed = () => C().gear.length + Object.entries(C().bag).reduce((a, [k, n]) => a + (ITEMS[k] ? stacksOf(k, n) : 0), 0);
export const freeSlots = () => capacity() - slotsUsed();
// how many of an item fit right now (topping up a stack never needs a new slot)
export function roomFor(k, n){ const have = C().bag[k] || 0, free = freeSlots(); let fit = 0;
  while(fit < n){ const extra = stacksOf(k, have + fit + 1) - stacksOf(k, have); if(extra > 0 && extra > free) break; fit++; } return fit; }
// add items to your bags; returns how many fitted
export function addItem(k, n){ const fit = roomFor(k, n); if(fit) C().bag[k] = (C().bag[k] || 0) + fit; if(fit < n) H.err("Your bags are full"); return fit; }
export function removeItem(k, n){ C().bag[k] = (C().bag[k] || 0) - n; if(C().bag[k] <= 0) delete C().bag[k]; }
export function gainGear(it, how){
  if(freeSlots() < 1){ H.log(`Your bags are full. [${it.n}] was lost.`, "#ff6b5e"); return false; }
  C().gear.push(it); H.log(`${how || "You received"}: [${it.n}]`, QUAL[it.q].color);
  if(it.q >= 4) H.banner(QUAL[it.q].name + " item!", it.n);
  H.refresh(); return true;
}
export function equipGear(id){
  const g = C().gear, i = g.findIndex(x => x.id === id); if(i < 0) return; const it = g[i];
  if(!canWear(it, C().cls)) return H.err(`A ${CLASSES[C().cls].name} cannot use ${gearTypeName(it).toLowerCase()}.`);
  if(C().level < it.il) return H.err(`Requires level ${it.il}.`);
  g.splice(i, 1); const old = C().eq[it.slot]; if(old) g.push(old);
  C().eq[it.slot] = it; recompute(false); H.log(`You equipped ${it.n}.`, QUAL[it.q].color); H.save(); H.refresh(); H.onForm();
}
export function unequipGear(slot){ const it = C().eq[slot]; if(!it) return; if(freeSlots() < 1) return H.err("Your bags are full");
  delete C().eq[slot]; C().gear.push(it); recompute(false); H.save(); H.refresh(); H.onForm(); }
// bags: put one from your inventory into a bag slot (slot = which one, or the first empty), or take one out
export function equipBag(k, slot){ const B = bagsOf(), I = ITEMS[k]; if(!I || I.kind !== "bag" || !C().bag[k]) return;
  const i = slot != null ? slot : B.indexOf(null); if(i < 0) return H.err("All four bag slots are in use. Drag the bag onto a bag slot to swap.");
  const old = B[i]; if(old && capacity() - ITEMS[old].slots + I.slots < slotsUsed()) return H.err("Empty the bag first");
  removeItem(k, 1); B[i] = k; if(old) C().bag[old] = (C().bag[old] || 0) + 1;
  H.log(`You equip ${I.name} (${I.slots} slots).`, "#d9e3e7"); H.save(); H.refresh(); }
export function unequipBag(i){ const B = bagsOf(), k = B[i]; if(!k) return;
  if(capacity() - ITEMS[k].slots < slotsUsed() + 1) return H.err("Empty the bag first");
  B[i] = null; C().bag[k] = (C().bag[k] || 0) + 1; H.save(); H.refresh(); }
export function destroyItem(k, n){ removeItem(k, n); H.save(); H.refresh(); }
export function destroyGear(id){ C().gear = C().gear.filter(x => x.id !== id); H.save(); H.refresh(); }
export function usePotion(kind){
  if(P.dead) return;
  const k = kind === "hp" ? ["potHp3", "potHp2", "potHp"].find(x => C().bag[x] > 0) : ["potMana2", "potMana"].find(x => C().bag[x] > 0);
  if(!k) return H.err(kind === "hp" ? "You have no healing potions" : "You have no mana potions");
  useItem(k);
}
export const POT_CD = 120;
const ELIXIR_BUFFS = ["elixir", "ironskin", "keen", "sage"];
export function useItem(k){
  if(!C().bag[k] || P.dead || P.flying) return;
  if(k.startsWith("pot")){ if(P.potCd > 0) return H.err("Potions are not ready yet"); P.potCd = POT_CD; }   // healing and mana potions share one cooldown
  if(k.startsWith("elixir")) for(const b of ELIXIR_BUFFS) delete P.buffs[b];                 // one elixir at a time: a new one replaces the old
  if(k === "potHp") healP(P.maxHp * 0.4);
  else if(k === "potHp2") healP(P.maxHp * 0.75);
  else if(k === "potHp3") healP(P.maxHp);
  else if(k === "potMana" || k === "potMana2"){ P.mana = Math.min(P.maxMana, P.mana + P.maxMana * (k === "potMana2" ? 1 : 0.5)); H.floatText(P, "+mana", "#7fb2ff"); }
  else if(k === "elixir") buff("elixir", 300);
  else if(k === "elixirIron") buff("ironskin", 600);
  else if(k === "elixirKeen") buff("keen", 600);
  else if(k === "elixirSage") buff("sage", 600);
  else return;
  removeItem(k, 1); burst(P.px, P.py, "#ff6b8a", 8); H.refresh();
}

// ---------------------------------------------------------------- resting: sit down out of combat for faster health and mana
export function canRest(){ if(P.dead) return "You cannot rest now"; if(P.combatT > 0) return "You cannot rest in combat"; if(P.form) return "Return to normal form to rest"; return null; }
export function sitDown(){ const why = canRest(); if(why) return H.err(why); if(P.mount) H.dismount(); P.sitting = true; P.sitFull = false; P.casting = null; P.auto = false; P.dest = null; H.floatText(P, "Resting", "#9fd6e8"); }
export function standUp(){ P.sitting = false; }
export function toggleRest(){ if(P.sitting) standUp(); else sitDown(); }

// ---------------------------------------------------------------- pets: a hunter's bear (tank) or wolf (damage); a warlock's Imp (casts Firebolt) or Voidwalker (tank). One at a time.
const GROWL_CD = 12, GROWL_TAUNT = 3;
// hp = share of your max health, taken = share of damage it takes, coef = attack power per hit, atk = seconds between hits, threat = aggro per damage, ownerThreat = how much of YOUR damage counts while this pet is out
export const PETS = {
  bear: {name: "Bear", sp: 125, hp: 1.2, taken: 0.85, coef: 0.18, atk: 2.0, threat: 4, ownerThreat: 0.8, r: 0.6, role: "tank", res: "rage"},
  wolf: {name: "Wolf", sp: 135, hp: 0.8, taken: 1.0, coef: 0.20, atk: 1.1, threat: 0.5, ownerThreat: 1, r: 0.5, role: "dps", res: "energy"},
  imp: {name: "Imp", sp: 120, hp: 0.55, taken: 1.1, coef: 0.38, atk: 2.2, threat: 0.4, ownerThreat: 1, r: 0.35, role: "caster", res: "mana", school: "fire", range: 13},
  voidwalker: {name: "Voidwalker", sp: 115, hp: 1.4, taken: 0.9, coef: 0.08, atk: 2.0, threat: 3, ownerThreat: 0.8, r: 0.6, role: "tank", res: "mana", school: "shadow"}
};
// a tank pet's three skills: the taunt, the hit-everything skill and the single-target threat strike
const TANK_SK = {bear: {taunt: "growl", aoe: "sweep", one: "maul"}, voidwalker: {taunt: "torment", aoe: "suffering", one: "voidstrike"}};
const petRole = () => pet ? PETS[pet.kind].role : null;
// the pet's own skills (shown on the pet bar): each can be switched off so the pet doesn't use it
export const PET_SKILLS = {     // m: the cost, cast and cooldown line of the tooltip
  bear: [{id: "growl", name: "Growl", icon: "horn", color: "#e6bd5c", m: "12 sec cooldown", desc: "Taunts the target, forcing it to attack your bear for 3 sec."},
         {id: "sweep", name: "Sweep", icon: "whirl", color: "#d84a42", m: "40 rage", desc: "Strikes all nearby enemies."},
         {id: "maul", name: "Maul", icon: "claw", color: "#c8783a", m: "25 rage", desc: "A heavy strike that causes a high amount of threat."}],
  wolf: [{id: "claw", name: "Claw", icon: "claw", color: "#e8c84a", m: "40 energy", desc: "A powerful strike."}],
  imp: [{id: "firebolt", name: "Firebolt", icon: "flame", color: "#ff7a2a", m: "12 mana · 1.5 sec cast", desc: "Hurls a fiery bolt at the target."}],
  voidwalker: [{id: "torment", name: "Torment", icon: "horn", color: "#8a6ad0", m: "12 sec cooldown", desc: "Taunts the target, forcing it to attack your Voidwalker for 3 sec."},
         {id: "suffering", name: "Suffering", icon: "whirl", color: "#6a4ab0", m: "20 mana · 8 sec cooldown", desc: "Strikes all nearby enemies."},
         {id: "voidstrike", name: "Void Strike", icon: "claw", color: "#8a5ad0", m: "10 mana · 5 sec cooldown", desc: "A heavy strike that causes a high amount of threat."}]
};
export const PET_CLASSES = new Set(["hunter", "warlock"]);
export const petSkillOn = id => !(C().petOff && C().petOff[id]);
// switching a pet ability on or off (a glowing ring on the pet bar shows which are on)
export function togglePetSkill(id){ const o = C().petOff || (C().petOff = {}); if(o[id]) delete o[id]; else o[id] = true; H.save(); }
// pet orders: "assist" (helps you when you fight), "attack" (goes for the target you gave it), "follow" (stops fighting and stays with you until the fight is over or you order an attack)
export function petAttackCmd(){ if(!pet || pet.dead) return H.err("You have no pet"); const t = P.target;
  if(!t || t.dead || t.state === "return") return H.err("You have no target");
  if(distU(t, P) > 40) return H.err("Too far away"); pet.mode = "attack"; pet.cmdT = t; H.floatText(pet, "Attack!", "#e6bd5c"); }
export function petFollowCmd(){ if(!pet || pet.dead) return H.err("You have no pet"); pet.mode = "follow"; pet.cmdT = null; pet.path = null; H.floatText(pet, "Follow", "#9fd6e8"); }
let pet = null, PET_ATK = false, TH_MULT = 1;   /* TH_MULT: extra threat for the current hit (Maul) */
const MAUL_COST = 25, MAUL_CD = 3, MAUL_COEF = 0.45, MAUL_THREAT = 2, IMP_BOLT = 12;
export const getPet = () => pet;
export function petFight(){ return P.combatT > 0 || mobs.some(m => !m.dead && m.state === "chase" && distU(m, P) < 40); }
const petMaxHp = kind => Math.round(P.maxHp * PETS[kind].hp * (1 + teff("pethp")));
function petMake(kind){ const d = PETS[kind], mh = petMaxHp(kind);
  const mesh = kind === "bear" ? makeBearForm() : kind === "imp" ? makeImp() : kind === "voidwalker" ? makeVoidwalker() : makeWolf(); if(kind === "bear") mesh.scale.setScalar(0.85); else if(kind === "wolf" && !mesh.userData.animal) mesh.traverse(o => { if(o.isMesh && o.material.color){ o.material = o.material.clone(); o.material.color.offsetHSL(0.07, 0.25, -0.05); } });
  scene.add(mesh);
  return withPx({kind, name: d.name, x: P.x - Math.sin(P.rot) * 1.4, z: P.z - Math.cos(P.rot) * 1.4, rot: P.rot, r: d.r, hp: mh, maxHp: mh, dead: false, mesh, walk: 0, moving: false, attackAnim: 0, flash: 0,
    atkT: 1, growl: 3, res: d.res === "energy" || d.res === "mana" ? 100 : 0, buffs: {}, hots: [], shield: 0, clawT: 0, sweepT: 0, path: null, owner: C().id, deadT: 0, mode: "assist", cmdT: null}); }
// a dead pet stays dead (also after logging out or reloading) until it is called again
function petDied(){ pet.hp = 0; pet.dead = true; pet.deadT = 0; C().petDead = true; H.log(`Your ${pet.name.toLowerCase()} has died.`, "#ff8a7a"); H.save(); }
function petRemove(){ if(pet){ scene.remove(pet.mesh); pet = null; } E.pet = null; }
export function petCallCheck(kind){ if(petFight()) return "You cannot call a pet in combat"; if(pet && !pet.dead && pet.kind === kind) return `Your ${PETS[kind].name.toLowerCase()} is already with you`; return true; }
export function petCall(kind){ if(petFight()) return H.err("You cannot call a pet right now");
  petRemove(); C().petType = kind; delete C().petDead; pet = petMake(kind); E.pet = pet; burst(pet.px, pet.py, "#e6bd5c", 14); H.floatText(pet, PETS[kind].name + " called", "#8fe39a", true); H.log(`You call your ${PETS[kind].name.toLowerCase()}.`, "#8fe39a"); H.save(); }
export function petDismiss(){ if(!pet) return; H.log(`You dismiss your ${PETS[pet.kind].name.toLowerCase()}.`, "#9fd6e8"); burst(pet.px, pet.py, "#9fd6e8", 10); petRemove(); C().petType = null; delete C().petDead; H.save(); }
// Mend Pet / Health Funnel: one second of healing while channeling (false when there is no pet to heal, which ends the channel)
export function petHealTick(frac){ if(!pet || pet.dead) return false; const h = Math.round(pet.maxHp * frac * (1 + 0.25 * T("h_mend"))); if(T("h_mend")) healP(h * 0.15 * T("h_mend"));
  pet.hp = Math.min(pet.maxHp, pet.hp + h); H.floatText(pet, "+" + h, "#62d36b"); return true; }
export function petMend(){ if(!pet || pet.dead) return; const h = Math.round(pet.maxHp * 0.4 * (1 + 0.25 * T("h_mend"))); if(T("h_mend")) healP(h * 0.15 * T("h_mend")); pet.hp = Math.min(pet.maxHp, pet.hp + h); H.floatText(pet, "+" + h, "#62d36b"); burst(pet.px, pet.py, "#62d36b", 8); }
export function petDamage(raw, src){ if(!pet || pet.dead) return; const amt = Math.max(1, Math.round(raw * rand(0.9, 1.1) * PETS[pet.kind].taken));
  let dmg = amt; if(pet.shield > 0){ const ab = Math.min(pet.shield, dmg); pet.shield -= ab; dmg -= ab; if(ab > 0) H.floatText(pet, "Absorbed", "#fff6d0"); if(dmg <= 0) return; }
  pet.hp -= dmg; pet.flash = 0.15; if(PETS[pet.kind].res === "rage") pet.res = Math.min(100, pet.res + 5); H.floatText(pet, "" + dmg, "#ff9a7a");
  if(pet.hp <= 0) petDied(); }
export const petAtk = () => PET_ATK;
function petStrike(t, coef, thm = 1){ if(!t || t.dead) return; const amt = Math.max(1, Math.round((C().cls === "warlock" ? spow() : pow()) * coef * genMult() * (1 + teff("petdmg")) * (pet && pet.wrathT > 0 ? 1.5 : 1) * rand(0.92, 1.08) * lvlPenalty(t)));
  PET_ATK = true; TH_MULT = thm; try{ damageMob(t, amt, false, PETS[pet.kind].school || "phys"); } finally{ PET_ATK = false; TH_MULT = 1; } }
// the Imp's Firebolt: a fire bolt from the pet (its damage follows your spell power, which grows with your Intellect)
function petBolt(t, coef, size){ if(!t || t.dead) return; proj(t, "#ff7a2a", size, () => petStrike(t, coef), null, 520, {x: pet.x, z: pet.z, y: 0.9}); }
// selecting your pet: heals you cast then go to it (scaled to its health)
export const petSelected = () => !!(P.petSel && pet && !pet.dead);
const PET_HEALS = new Set(["heal", "renew", "pws", "palheal", "touch", "rejuv", "bloom", "healwave"]);
function petHealTarget(id){ return PET_HEALS.has(id) && petSelected() ? pet : null; }
function castOnPet(a, t){ const cap = {scale: pet.maxHp / P.maxHp, fx: []}; CO.setCap(cap); try{ a.run(t); } finally{ CO.setCap(null); }
  for(const f of cap.fx){ if(f[0] === "heal"){ const n = Math.round(f[1]); pet.hp = Math.min(pet.maxHp, pet.hp + n); H.floatText(pet, "+" + n, "#7be08a"); }
    else if(f[0] === "hot"){ pet.hots = pet.hots.filter(h => h.key !== f[1]); pet.hots.push({key: f[1], per: f[2] / f[3], left: f[3], tick: 1, bloom: f[4] || 0}); } else if(f[0] === "shield"){ pet.shield = Math.max(pet.shield || 0, f[1]); pet.shieldT = f[2]; } }
  CO.healThreat(CO.fxThreat(cap.fx), CO.on() ? CO.myId() + ":pet" : "pet"); burst(pet.px, pet.py, SCHOOL_COLOR[a.school] || "#fff", 12); }
// what is on your pet right now (for its frame)
export function petAuras(){ if(!pet || pet.dead) return []; const L = [];
  if(pet.wrathT > 0) L.push({id: C().cls === "warlock" ? "demonfrenzy" : "bestialwrath", left: pet.wrathT});
  for(const h of pet.hots) L.push({id: h.key, left: h.left});
  if(pet.shield > 0) L.push({shield: true, left: pet.shieldT || 0, name: `Shield (${Math.ceil(pet.shield)} left)`});
  if(pet.growlT > 0) L.push({taunt: true, left: pet.growlT});
  return L; }
// Beast Mastery's active skills: Intimidation (the pet stuns its target) and Bestial Wrath (the pet goes berserk)
const petFoe = () => pet && pet.curT && !pet.curT.dead ? pet.curT : P.target && !P.target.dead ? P.target : null;
export function petIntimidateCheck(){ if(!pet || pet.dead) return "You have no pet"; const t = petFoe(); if(!t) return "Your pet has no target"; if(distU(pet, t) > pet.r + t.r + 3) return "Your pet is too far from its target"; return true; }
export function petIntimidate(){ const t = petFoe(); if(!t) return; stun(t, 3); pet.attackAnim = 1; H.floatText(pet, "Intimidation!", "#e0a050", true); ring(pet.px, pet.py, 35, "#e0a050"); }
export function petWrath(){ if(!pet || pet.dead) return; pet.wrathT = 10; H.floatText(pet, C().cls === "warlock" ? "Demonic Frenzy!" : "Bestial Wrath!", "#ff5a3a", true); burst(pet.px, pet.py, "#ff5a3a", 16); }
// your pet goes away while you are a spirit (it comes back when you do)
export function petStash(){ petRemove(); }
// you died: the pet dies or the demon vanishes, and it does not come back by itself
export function petLost(){ if(pet){ if(!pet.dead) H.log(C().cls === "warlock" ? `Your ${pet.name} vanishes.` : `Your ${pet.name.toLowerCase()} has died.`, "#ff8a7a"); burst(pet.px, pet.py, "#7a7a8a", 10); petRemove(); } if(C()){ C().petType = null; delete C().petDead; } }
// call when the character changes: brings back the pet you had
export function petLoad(){ petRemove(); if(PET_CLASSES.has(C().cls) && C().petType && PETS[C().petType]){ pet = petMake(C().petType); E.pet = pet; if(C().petDead) Object.assign(pet, {hp: 0, dead: true, deadT: 99}); } }
export function updPet(dt, blockedFn, tryMoveFn, turnTo){
  if(!pet) return;
  const d = PETS[pet.kind];
  { const mh = petMaxHp(pet.kind); if(mh !== pet.maxHp){ pet.hp = Math.min(mh, pet.hp * mh / pet.maxHp); pet.maxHp = mh; } }
  pet.wrathT = Math.max(0, (pet.wrathT || 0) - dt); pet.growlT = Math.max(0, (pet.growlT || 0) - dt);
  if(pet.shield > 0 && (pet.shieldT -= dt) <= 0) pet.shield = 0;
  if(!pet.dead){ for(const h of pet.hots){ h.tick -= dt; if(h.tick <= 0){ h.tick += 1; h.left -= 1; pet.hp = Math.min(pet.maxHp, pet.hp + h.per + (h.left <= 0 && h.bloom ? h.bloom : 0)); } } pet.hots = pet.hots.filter(h => h.left > 0); }
  if(T("h_bond") && !pet.dead && !P.dead && (pet.bondT = (pet.bondT || 0) + dt) >= 5){ pet.bondT -= 5; const k = 0.006 * T("h_bond"); pet.hp = Math.min(pet.maxHp, pet.hp + pet.maxHp * k); P.hp = Math.min(P.maxHp, P.hp + P.maxHp * k); }   // Spirit Bond
  pet.flash = Math.max(0, pet.flash - dt); pet.attackAnim = Math.max(0, pet.attackAnim - dt * 3); pet.atkT -= dt; pet.growl = Math.max(0, pet.growl - dt); pet.clawT = Math.max(0, pet.clawT - dt); pet.sweepT = Math.max(0, pet.sweepT - dt); pet.maulT = Math.max(0, (pet.maulT || 0) - dt);
  pet.moving = false;
  if(distU(pet, P) > 45 || (P.dead && !pet.dead)){ pet.x = P.x - Math.sin(P.rot) * 1.4; pet.z = P.z - Math.cos(P.rot) * 1.4; pet.path = null; }
  if(pet.dead){ pet.deadT += dt; return; }
  if(P.dead) return;
  const fight = petFight();
  if(!fight) pet.hp = Math.min(pet.maxHp, pet.hp + pet.maxHp * 0.011 * dt);   // out of combat: about 1.5 min from empty to full, like you
  if(d.res === "energy") pet.res = Math.min(100, pet.res + 12 * dt);                    // wolf: energy; Imp and Voidwalker: mana; bear: rage
  else if(d.res === "mana") pet.res = Math.min(100, pet.res + (fight ? 4 : 15) * dt); else if(!fight) pet.res = Math.max(0, pet.res - 5 * dt);
  const demon = d.res === "mana";
  const tank = d.role === "tank", SK = TANK_SK[pet.kind] || {};
  // who to fight: the target you ordered it to attack; otherwise what you are attacking, or the nearest enemy that is after you; nothing while told to follow
  let t = null;
  if(pet.mode === "attack"){ const c = pet.cmdT; if(c && !c.dead && c.state !== "return" && distU(c, P) < 45) t = c; else { pet.mode = "assist"; pet.cmdT = null; } }
  if(pet.mode === "follow" && !fight) pet.mode = "assist";
  if(pet.mode === "assist"){
    const cur = pet.curT;                                   // it keeps fighting the enemy it started on, even when you change target; only Attack sends it elsewhere
    if(cur && !cur.dead && cur.state !== "return" && !(cur.polyT > 0) && distU(cur, P) < 30 && petFight()) t = cur;
    if(!t) t = (P.target && !P.target.dead && P.target.state !== "return" && P.combatT > 0 && distU(P.target, P) < 26 && !(P.target.polyT > 0 && !P.auto)) ? P.target : null;   // (it leaves a sheep alone unless you attack it)
    if(!t){ let bd = 18; for(const m of mobs){ if(m.dead || m.state !== "chase" || m.polyT > 0) continue; const dd = distU(m, P); if(dd < bd){ bd = dd; t = m; } } } }
  pet.curT = t;
  if(tank && petSkillOn(SK.taunt) && pet.growl <= 0 && t && distU(pet, t) < pet.r + t.r + 1.7){   // Growl: free, forces the enemy onto the bear for a few seconds
    pet.growl = GROWL_CD; if(CO.coopMob(t)) CO.taunt(t); else { t.tauntT = GROWL_TAUNT; t.thPet = Math.max(t.thPet || 0, (t.thMe || 0) * 1.3 + 40); }
    H.floatText(pet, pet.kind === "bear" ? "Growl!" : "Torment!", "#e6bd5c", true); ring(pet.px, pet.py, 40, "#e6bd5c"); pet.attackAnim = 1; pet.growlT = GROWL_TAUNT; }
  if(tank && petSkillOn(SK.aoe) && t && pet.res >= (demon ? 20 : 40) && pet.sweepT <= 0){            // Sweep (40 rage) / Suffering (20 mana, 8 sec cooldown): hits every enemy around it
    const near = mobs.filter(m => !m.dead && m.state === "chase" && distU(m, pet) < 3.9);
    if(near.length >= 2){ pet.res -= demon ? 20 : 40; pet.sweepT = demon ? 8 : 1.5; pet.attackAnim = 1; ring(pet.px, pet.py, 50, "#d84a42"); H.floatText(pet, pet.kind === "bear" ? "Sweep" : "Suffering", "#ff8a7a"); for(const m of near) petStrike(m, 0.5); } }
  const sp = (t ? d.sp : null);
  if(pet.casting && (!t || t !== pet.casting.t || t.dead || distU(pet, t) > pet.r + t.r + d.range + 0.5)) pet.casting = null;   // the Imp stops casting when its target is gone or out of range
  if(t && d.role === "caster" && pet.casting){ turnTo(pet, t.x - pet.x, t.z - pet.z, dt, 12); pet.casting.left -= dt;           // Firebolt: 1.5 sec cast, 12 mana; it stands still while casting
    if(pet.casting.left <= 0){ pet.casting = null; pet.res -= IMP_BOLT; pet.attackAnim = 1; petBolt(t, d.coef, 5); pet.atkT = 0.3; } }
  else if(t){
    const reach = pet.r + t.r + (d.range ? d.range : 0.5);
    // the Imp starts casting Firebolt when it is ready (and Firebolt is switched on)
    if(d.role === "caster" && petSkillOn("firebolt") && distU(pet, t) <= reach && pet.atkT <= 0 && pet.res >= IMP_BOLT && !pet.casting && !t.dead){ const ct = 1.5 / (pet.wrathT > 0 ? 1.3 : 1); pet.casting = {t, left: ct, total: ct}; }
    if(distU(pet, t) > reach){ const dir = steer(pet, t.x, t.z, dt, blockedFn); if(dir && tryMoveFn(pet, dir.dx * sp / PXU * dt, dir.dz * sp / PXU * dt)){ pet.moving = true; turnTo(pet, dir.dx, dir.dz, dt, 12); } }
    else { turnTo(pet, t.x - pet.x, t.z - pet.z, dt, 12);
      if(pet.atkT <= 0 && d.role !== "caster"){ pet.atkT = d.atk / ((1 + 0.07 * T("h_frenzy")) * (pet.wrathT > 0 ? 1.3 : 1)); pet.attackAnim = 1; petStrike(t, d.coef); if(tank && !demon) pet.res = Math.min(100, pet.res + 8); }   // (the Imp's shooting animation plays when its bolt leaves)
      if(tank && petSkillOn(SK.one) && pet.res >= (demon ? 10 : MAUL_COST) && pet.maulT <= 0 && !t.dead && !(petSkillOn(SK.aoe) && pet.sweepT <= 0 && mobs.filter(m => !m.dead && m.state === "chase" && distU(m, pet) < 3.9).length >= 2)){   // Maul (25 rage) / Void Strike (10 mana, 5 sec cooldown): single target, extra threat; Sweep goes first when several enemies are close
        pet.res -= demon ? 10 : MAUL_COST; pet.maulT = demon ? 5 : MAUL_CD; pet.attackAnim = 1; H.floatText(pet, pet.kind === "bear" ? "Maul" : "Void Strike", "#e8a060"); petStrike(t, MAUL_COEF, MAUL_THREAT); }
      if(pet.kind === "wolf" && petSkillOn("claw") && pet.res >= 40 && pet.clawT <= 0 && !t.dead){ pet.res -= 40; pet.clawT = 1.2; pet.attackAnim = 1; H.floatText(pet, "Claw", "#e8c84a"); petStrike(t, 0.55); } }
  } else if(distU(pet, P) > 3){                                              // follow you at your speed (faster when far behind)
    const gx = P.x - Math.sin(P.rot) * 1.6, gz = P.z - Math.cos(P.rot) * 1.6, spd = playerSpeed() * (distU(pet, P) > 9 ? 1.3 : 1);
    const dir = steer(pet, gx, gz, dt, blockedFn); if(dir && tryMoveFn(pet, dir.dx * spd * dt, dir.dz * spd * dt)){ pet.moving = true; turnTo(pet, dir.dx, dir.dz, dt, 10); } }
  // stuck (on a cliff edge or behind rocks) while it should be moving: it finds its way back to you
  const wants = pet.casting ? false : t ? distU(pet, t) > pet.r + t.r + (d.range || 0.5) : distU(pet, P) > 3;
  pet.stuckT = wants && !pet.moving ? (pet.stuckT || 0) + dt : 0;
  if(pet.stuckT > 2.5 && distU(pet, P) > 3){ pet.x = P.x - Math.sin(P.rot) * 1.4; pet.z = P.z - Math.cos(P.rot) * 1.4; pet.path = null; pet.stuckT = 0; if(pet.mode === "attack"){ pet.mode = "assist"; pet.cmdT = null; } }
  pet.walk = pet.moving ? pet.walk + dt * 10 : pet.walk * 0.85;
}
// ---------------------------------------------------------------- shaman totems: one of each element (Fire, Earth, Water, Air); placed at your feet
const TOTEMS = {
  searing: {el: "fire", name: "Searing Totem", dur: 30, color: 0xd84a1a, tick: 1.8},
  magma: {el: "fire", name: "Magma Totem", dur: 20, color: 0xff6a1a, tick: 2},
  stoneskin: {el: "earth", name: "Stoneskin Totem", dur: 120, color: 0x9a8a70, tick: 3},
  strength: {el: "earth", name: "Strength of Earth Totem", dur: 120, color: 0xb88a50, tick: 3},
  hstream: {el: "water", name: "Healing Stream Totem", dur: 60, color: 0x4aa0e0, tick: 2},
  graceair: {el: "air", name: "Grace of Air Totem", dur: 120, color: 0xbfe8ff, tick: 3}
};
export const TOTEM_OF = {searing: "searing", magma: "magma", stoneskin: "stoneskin", strengthtotem: "strength", hstream: "hstream", graceair: "graceair"};   // ability → totem
export const TOTEM_EL = {fire: "Fire", earth: "Earth", water: "Water", air: "Air"};
const totems = [];
// where each element's totem goes, in a square around you: [ahead, to the left] in yards — Earth front left, Fire front right, Water back left, Air back right
const TOTEM_SPOT = {earth: [1.1, 1.1], fire: [1.1, -1.1], water: [-1.1, 1.1], air: [-1.1, -1.1]};
const TOTEM_R = 8;                                   // how close you (and friends) must stand to an Earth or Water totem
function dropTotem(o){ scene.remove(o.mesh); o.gone = true; }
export function clearTotems(){ for(const o of totems) dropTotem(o); totems.length = 0; }
export function totem(kind){ const d = TOTEMS[kind];
  for(const o of totems) if(o.el === d.el) dropTotem(o);
  const [f, sd] = TOTEM_SPOT[d.el], fx = Math.sin(P.rot), fz = Math.cos(P.rot);   // ahead and to the left of where you face
  const x = P.x + fx * f + fz * sd, z = P.z + fz * f - fx * sd, mesh = makeTotem(d.color); mesh.position.set(x, height(x, z), z); scene.add(mesh);
  totems.push({kind, el: d.el, x, z, left: d.dur, t: 0.3, mesh}); ring(x * PXU, z * PXU, 40, "#" + d.color.toString(16).padStart(6, "0"));
  for(let i = totems.length - 1; i >= 0; i--) if(totems[i].gone) totems.splice(i, 1); }
export const totemList = () => totems.filter(o => !o.gone).map(o => ({kind: o.kind, el: o.el, name: TOTEMS[o.kind].name, left: o.left}));
export function cancelTotem(kind){ for(const o of totems) if(o.kind === kind) dropTotem(o); for(let i = totems.length - 1; i >= 0; i--) if(totems[i].gone) totems.splice(i, 1); }
function updTotems(dt){ if(!totems.length) return;
  for(const o of totems){ o.left -= dt; o.t -= dt;
    if(o.left <= 0 || P.dead || Math.hypot(P.x - o.x, P.z - o.z) > 40 || regionOf(P.x) !== regionOf(o.x)){ dropTotem(o); continue; }
    const near = Math.hypot(P.x - o.x, P.z - o.z) < TOTEM_R, d = TOTEMS[o.kind];
    if(o.kind === "stoneskin" && near) P.buffs.stskin = 1; if(o.kind === "strength" && near) P.buffs.earthstr = 1; if(o.kind === "graceair" && near) P.buffs.airgrace = 1;
    if(o.t > 0) continue; o.t += d.tick;
    if(o.kind === "searing"){ let best = null, bd = 9; for(const m of mobs){ if(m.dead || m.state === "return" || m.polyT > 0) continue; const dd = Math.hypot(m.x - o.x, m.z - o.z) - m.r; if(dd < bd && los(o.x, height(o.x, o.z) + 1.2, o.z, m.x, height(m.x, m.z) + 1, m.z)){ bd = dd; best = m; } }
      if(best){ const m = best; proj(m, "#ff7a2a", 4, () => hit(m, spow() * 0.55, "fire", "searing"), null, 520, {x: o.x, z: o.z, y: 1.1}); } }
    else if(o.kind === "magma"){ ring(o.x * PXU, o.z * PXU, 92, "#ff6a1a"); aoe(o.x * PXU, o.z * PXU, 92, m => hit(m, spow() * 0.6, "fire", "magma")); }
    else if(o.kind === "hstream"){ if(near) healP(P.maxHp * 0.03); CO.groupFx(TOTEM_R * PXU, [["healPct", 0.03]], d.name); }
    else if(o.kind === "stoneskin") CO.groupFx(TOTEM_R * PXU, [["buff", "stskin", 3.5]], d.name);
    else if(o.kind === "strength") CO.groupFx(TOTEM_R * PXU, [["buff", "earthstr", 3.5]], d.name);
    else if(o.kind === "graceair") CO.groupFx(TOTEM_R * PXU, [["buff", "airgrace", 3.5]], d.name); }
  for(let i = totems.length - 1; i >= 0; i--) if(totems[i].gone) totems.splice(i, 1); }

// who a monster goes after: you, or your pet (highest threat wins; Growl forces the pet for a few seconds)
export function mobTarget(m){
  if(m.meTauntT > 0 && !P.dead) return P;
  if(!pet || pet.dead || distU(pet, m) > 30) return P;
  if(P.dead) return pet;
  if(m.tauntT > 0) return pet;
  const tm = m.thMe || 0, tp = m.thPet || 0;
  if(!tm && !tp) return distU(m, pet) < distU(m, P) ? pet : P;
  if(m.tgtPet) return tm > tp ? P : pet;          // the monster always goes after whoever has the most threat
  return tp > tm ? pet : P;
}

// the helper table the Rimfrost 1 ability code calls
// behind the target: in the half circle at its back
const behind = t => !!t && Math.sin(t.rot) * (P.x - t.x) + Math.cos(t.rot) * (P.z - t.z) < 0;
Object.assign(E, {playerTaunt, behind, healMult, rezCheck: () => CO.rezCheck(), rezSend: l => CO.rezSend(l), breakStealth, curse, totem, finisher, drain, shockCd, targetsMe: m => CO.targetsMe(m), evade: m => H.evade(m), willOfTheDead: () => H.willOfTheDead(), coopGroupFx: (...a) => CO.groupFx(...a), petCallCheck, petCall, petMend, petHealTick, wandToggle, petDismiss, petFight, petIntimidateCheck, petIntimidate, petWrath, pet: null, pow, spow, hit, proj, slash, burst, ring, dot, aoe, healP, buff, stun, fear, polymorph, lastStand, slow, zone, tmul, setForm, root, hot, addCP, addRes, shieldP, pdist, fmt, T});
