// The people of Rimfrost (Rimfrost 1's towns and camps), the quests they give, and the things you pick up for them.
import {HUBS, TS} from "./worlddata.js";
import {CLASSES, RACE_CLASSES} from "./rimdata.js";

// ---------------------------------------------------------------- people
// role: "quest" | "vendor" (shop: "goods" = potions and elixirs, "basic" = potions, "smith" = equipment) | "trainer" (trains: the one class they teach)
const HUB_IL = {frostvik: 5, holgerstuga: 10, lovhem: 5, manglanta: 10, bergsdal: 5, snostugan: 10, brannmark: 5, kanjonlagret: 10, traskvakten: 20, askvakten: 25, isporten: 30, bleksted: 5, benvakten: 10, stormhaven: 30, solace: 32, vinewatch: 34, sunwell: 36, thornhold: 38, lastlight: 40};
const CLS = ["mage", "warrior", "hunter", "priest", "druid", "paladin", "warlock", "rogue", "shaman"];
const list = [];
const add = (hub, arr) => arr.forEach(n => list.push({...n, hub}));
// a race town only has trainers for the classes that race can be (Rimhaven has them all)
const trainers = (hub, race, names) => add(hub, CLS.map((c, i) => ({id: hub + "_t_" + c, name: names[i], title: CLASSES[c].name + " Trainer", color: CLASSES[c].color, trains: c, race})).filter(t => RACE_CLASSES[race].includes(t.trains)));
add("frostvik", [{id: "edda", name: "Captain Edda", title: "Quest Giver", color: "#7b8fa8", race: "human"}, {id: "linnea", name: "Herbwife Linnea", title: "Alchemist", color: "#6aa06a", shop: "goods", race: "human"},
  {id: "bror", name: "Bror the Smith", title: "Blacksmith", color: "#a0683a", shop: "smith", race: "human"}, {id: "olle", name: "Olle the Merchant", title: "Merchant", color: "#c09a40", shop: "goods", race: "human"}]);
trainers("frostvik", "human", ["Archmage Vidar", "Weaponmaster Gunhild", "Huntmaster Arne", "Priestess Sigrid", "Ask the Druid", "Holmfrid the Knight", "Solvi the Shadowcaller", "Kettil the Quick", "Stormsinger Embla"]);
add("holgerstuga", [{id: "holger", name: "Holger the Forester", title: "Quest Giver", color: "#4f7a3a", race: "human"}]);
add("lovhem", [{id: "ilsa", name: "Warden Ilsa", title: "Quest Giver", color: "#7aa0b8", race: "elf"}, {id: "faelin", name: "Herbmaster Faelin", title: "Alchemist", color: "#6ab08a", shop: "goods", race: "elf"},
  {id: "elvar", name: "Elvar the Smith", title: "Blacksmith", color: "#9a8a6a", shop: "smith", race: "elf"}, {id: "mirel", name: "Mirel the Merchant", title: "Merchant", color: "#b89ad0", shop: "goods", race: "elf"}]);
trainers("lovhem", "elf", ["Magister Aelin", "Sylva the Bladedancer", "Bowmaster Eiron", "Moon Priestess Ylva", "Thal the Grovewarden", "Aerin the Lightknight", "Nyx the Felcaster", "Siv the Silent Blade", "Ael the Tidecaller"]);
add("manglanta", [{id: "lyra", name: "Lyra the Scout", title: "Quest Giver", color: "#5a6aa0", race: "elf"}]);
add("bergsdal", [{id: "hjalmar", name: "Foreman Hjalmar", title: "Quest Giver", color: "#8a6a4a", race: "dwarf"}, {id: "ingrid", name: "Ingrid the Brewer", title: "Alchemist", color: "#b08a4a", shop: "goods", race: "dwarf"},
  {id: "torvald", name: "Torvald the Smith", title: "Blacksmith", color: "#6a5a50", shop: "smith", race: "dwarf"}, {id: "bodil", name: "Bodil the Merchant", title: "Merchant", color: "#c09a40", shop: "goods", race: "dwarf"}]);
trainers("bergsdal", "dwarf", ["Runemaster Kalle", "Shieldbrother Ragnvald", "Ebba the Hunter", "Gunnar the Priest", "Hulda the Stonewise", "Shieldfather Brage", "Brokk the Hexer", "Finn Quickfingers", "Stormfather Odd"]);
add("snostugan", [{id: "sune", name: "Sune the Hunter", title: "Quest Giver", color: "#7a8ea0", race: "dwarf"}]);
add("brannmark", [{id: "ragna", name: "Chieftain Ragna", title: "Quest Giver", color: "#8a3a2a", race: "orc"}, {id: "urk", name: "Urk the Shaman", title: "Alchemist", color: "#6a8a4a", shop: "goods", race: "orc"},
  {id: "grosh", name: "Grosh the Smith", title: "Blacksmith", color: "#5a4a40", shop: "smith", race: "orc"}, {id: "zaga", name: "Zaga the Merchant", title: "Merchant", color: "#c09a40", shop: "goods", race: "orc"}]);
trainers("brannmark", "orc", ["Morg the Flamespeaker", "Thra the Bloodfighter", "Vash the Tracker", "Neka the Spiritspeaker", "Earthmother Grunda", "Grak the Sunwarrior", "Ghul the Demonbinder", "Rakka Shadowstep", "Durg the Farseer"]);
add("bleksted", [{id: "morten", name: "Morten the Gravedigger", title: "Quest Giver", color: "#5a5a6a", race: "undead"}, {id: "hilde", name: "Hilde the Apothecary", title: "Alchemist", color: "#6a7a5a", shop: "goods", race: "undead"},
  {id: "knota", name: "Knota the Smith", title: "Blacksmith", color: "#4a4a4a", shop: "smith", race: "undead"}, {id: "sorgsen", name: "Mournful the Merchant", title: "Merchant", color: "#8a7a6a", shop: "goods", race: "undead"}]);
trainers("bleksted", "undead", ["Selma the Gravemage", "Rolf the Bonewarrior", "Vira the Shadowhunter", "Marten the Shadowpriest", "Mossa the Druid", "Ture the Fallen Knight", "Sorrow the Cursed", "Silent Agna", "Ash the Spiritcaller"]);
add("benvakten", [{id: "ulvar", name: "Ulvar the Keeper", title: "Quest Giver", color: "#6a6a7a", race: "undead"}]);
add("kanjonlagret", [{id: "kruk", name: "Kruk the Tracker", title: "Quest Giver", color: "#7a5a3a", race: "orc"}]);
add("jarnfastet", [   // Rimhaven: everyone has their own spot (tiles from the centre)
  {id: "aldric", name: "Lord Regent Aldric", title: "Ruler of Rimhaven", color: "#c8a040", race: "human", at: [-2, -2]},
  {id: "brenna", name: "Captain Brenna", title: "Captain of the Guard", color: "#8a96a2", race: "dwarf", at: [2, -2]},
  {id: "ivo", name: "Loremaster Ivo", title: "Quest Giver", color: "#7a6ab0", race: "elf", at: [-2, 2]},
  {id: "halvard", name: "Commander Halvard", title: "Quest Giver", color: "#6a7a8a", race: "human", at: [2, 2]},
  {id: "t_mage", name: "Archmagus Solveig", title: "Mage Trainer", color: CLASSES.mage.color, trains: "mage", race: "human", at: [-3, -10]},
  {id: "t_priest", name: "High Priestess Liv", title: "Priest Trainer", color: CLASSES.priest.color, trains: "priest", race: "elf", at: [3, -10]},
  {id: "t_warrior", name: "Warlord Bjorn", title: "Warrior Trainer", color: CLASSES.warrior.color, trains: "warrior", race: "orc", at: [10, -3]},
  {id: "t_paladin", name: "Lord Commander Eir", title: "Paladin Trainer", color: CLASSES.paladin.color, trains: "paladin", race: "dwarf", at: [10, 3]},
  {id: "t_hunter", name: "Ranger-Captain Ulf", title: "Hunter Trainer", color: CLASSES.hunter.color, trains: "hunter", race: "undead", at: [-3, 10]},
  {id: "t_druid", name: "Archdruid Mira", title: "Druid Trainer", color: CLASSES.druid.color, trains: "druid", race: "elf", at: [3, 10]},
  {id: "t_warlock", name: "Demonologist Vera", title: "Warlock Trainer", color: CLASSES.warlock.color, trains: "warlock", race: "undead", at: [-6, -11]},
  {id: "t_rogue", name: "Shadowmaster Sten", title: "Rogue Trainer", color: CLASSES.rogue.color, trains: "rogue", race: "human", at: [-7, 9]},
  {id: "t_shaman", name: "Farseer Ulla", title: "Shaman Trainer", color: CLASSES.shaman.color, trains: "shaman", race: "orc", at: [12, 0]},
  {id: "armorer", name: "Gerd the Armorer", title: "Weapons & Armor", color: "#9aa4ad", shop: "smith", city: true, race: "dwarf", at: [-10, -4]},
  {id: "oreman", name: "Hakon the Smith", title: "Blacksmith", color: "#7a5a40", shop: "smith", city: true, race: "human", at: [-11, -1]},
  {id: "apoth", name: "Yrsa the Apothecary", title: "Alchemy & Potions", color: "#6ab08a", shop: "goods", race: "elf", at: [-11, 2]},
  {id: "arvid", name: "Quartermaster Arvid", title: "Merchant", color: "#c09a40", shop: "goods", race: "dwarf", at: [-9, 5]},
  {id: "stable", name: "Stablemaster Hrafn", title: "Riding Trainer & Mounts", color: "#8a6a4a", stable: true, race: "human", at: [6.4, 8.4]}]);
add("holgerstuga", [{id: "mattis", name: "Mattis the Peddler", title: "Merchant", color: "#a08a5a", shop: "basic", race: "human"}]);
add("manglanta", [{id: "sylis", name: "Sylis the Wanderer", title: "Merchant", color: "#6a9a7a", shop: "basic", race: "elf"}]);
add("snostugan", [{id: "gunnar", name: "Gunnar the Trapper", title: "Merchant", color: "#8a7a6a", shop: "basic", race: "dwarf"}]);
add("kanjonlagret", [{id: "drogg", name: "Drogg the Trader", title: "Merchant", color: "#7a6a3a", shop: "basic", race: "orc"}]);
add("benvakten", [{id: "vesper", name: "Vesper the Scavenger", title: "Merchant", color: "#6a6a7a", shop: "basic", race: "undead"}]);
add("traskvakten", [{id: "oswin", name: "Oswin the Marsh Guide", title: "Quest Giver", color: "#6a8a6a", race: "human"}]);
add("askvakten", [{id: "kira", name: "Scout Kira", title: "Quest Giver", color: "#b0684a", race: "human"}]);
add("isporten", [{id: "orm", name: "Veteran Orm", title: "Quest Giver", color: "#8a9ab0", race: "dwarf"}]);
add("traskvakten", [{id: "sigvard", name: "Sigvard the Witch Hunter", title: "Quest Giver", color: "#4a5a4a", race: "human"}, {id: "mora", name: "Old Mora", title: "Merchant", color: "#8a8a6a", shop: "goods", race: "orc"}]);
add("askvakten", [{id: "runa", name: "Runa the Warden", title: "Quest Giver", color: "#8a6a9a", race: "elf"}, {id: "siv", name: "Quartermaster Siv", title: "Merchant", color: "#c09a40", shop: "goods", race: "human"}]);
add("isporten", [{id: "hedda", name: "Hedda the Icewarden", title: "Quest Giver", color: "#8ab0c8", race: "dwarf"}, {id: "frode", name: "Frode the Merchant", title: "Merchant", color: "#c09a40", shop: "goods", race: "human"}]);
// the harbour and the Southern Reaches
add("stormhaven", [{id: "harbormaster", name: "Harbormaster Ylva", title: "Quest Giver", color: "#3a6a9a", race: "human"}, {id: "dagny", name: "Dagny the Chandler", title: "Merchant", color: "#c09a40", shop: "goods", race: "human"},
  {id: "torgeir", name: "Torgeir the Smith", title: "Blacksmith", color: "#7a5a40", shop: "smith", race: "dwarf"}]);
add("solace", [{id: "aldwin", name: "Governor Aldwin", title: "Quest Giver", color: "#c8a040", race: "human"}, {id: "mira", name: "Mira the Cartographer", title: "Quest Giver", color: "#6a8ab0", race: "elf"},
  {id: "sefa", name: "Sefa the Herbalist", title: "Alchemist", color: "#6ab08a", shop: "goods", race: "elf"}, {id: "brannoc", name: "Brannoc the Smith", title: "Blacksmith", color: "#6a5a50", shop: "smith", race: "dwarf"},
  {id: "lute", name: "Quartermaster Lute", title: "Merchant", color: "#c09a40", shop: "goods", race: "human"}]);
add("vinewatch", [{id: "tahl", name: "Ranger Tahl", title: "Quest Giver", color: "#4a8a4a", race: "elf"}, {id: "nessa", name: "Nessa the Trader", title: "Merchant", color: "#8a9a5a", shop: "goods", race: "elf"}]);
add("sunwell", [{id: "khamar", name: "Khamar the Oasis Keeper", title: "Quest Giver", color: "#c08a3a", race: "orc"}, {id: "zaira", name: "Zaira the Trader", title: "Merchant", color: "#c09a40", shop: "goods", race: "orc"},
  {id: "uzg", name: "Uzg the Smith", title: "Blacksmith", color: "#5a4a40", shop: "smith", race: "orc"}]);
add("thornhold", [{id: "hallgrim", name: "Thane Hallgrim", title: "Quest Giver", color: "#8a5a3a", race: "dwarf"}, {id: "hedvig", name: "Hedvig the Trader", title: "Merchant", color: "#a08a5a", shop: "goods", race: "dwarf"}]);
add("lastlight", [{id: "sera", name: "Lightwarden Sera", title: "Quest Giver", color: "#e0d080", race: "human"}, {id: "aldo", name: "Brother Aldo", title: "Quest Giver", color: "#9a8ac0", race: "undead"},
  {id: "corin", name: "Corin the Supplier", title: "Merchant", color: "#c09a40", shop: "goods", race: "human"}, {id: "ashka", name: "Ashka the Smith", title: "Blacksmith", color: "#4a4a4a", shop: "smith", race: "orc"}]);
// flight masters: one in every town (not the camps). Talk to one to learn its flight path, then fly between the ones you know.
const FLIERS = {frostvik: ["Gisle", "human"], holgerstuga: ["Tova", "human"], lovhem: ["Elyndra", "elf"], manglanta: ["Faren", "elf"], bergsdal: ["Hrodric", "dwarf"], snostugan: ["Asta", "dwarf"],
  brannmark: ["Grukk", "orc"], kanjonlagret: ["Varsha", "orc"], jarnfastet: ["Sigrun", "human"], traskvakten: ["Ebbe", "human"], askvakten: ["Kael", "elf"], isporten: ["Dvalin", "dwarf"],
  bleksted: ["Wither", "undead"], benvakten: ["Ossian", "undead"], stormhaven: ["Halla", "human"], solace: ["Corwin", "human"], vinewatch: ["Lirael", "elf"], sunwell: ["Rasha", "orc"],
  thornhold: ["Borin", "dwarf"], lastlight: ["Mourne", "undead"]};
// ship captains: they sail between Stormhaven and Port Solace (main.js puts them at the pier)
add("stormhaven", [{id: "cap_stormhaven", name: "Captain Maren", title: "Ship Captain", color: "#3a6a9a", ship: "solace", race: "human", at: [0, 6]}]);
add("solace", [{id: "cap_solace", name: "Captain Joss", title: "Ship Captain", color: "#3a6a9a", ship: "stormhaven", race: "human", at: [0, -6]}]);
for(const [hub, [nm, race]] of Object.entries(FLIERS)) if(HUBS[hub].kind !== "camp") add(hub, [{id: "fly_" + hub, name: nm + " the Drakerider", title: "Flight Master", color: "#c8a46a", flight: true, race, at: [0, 6]}]);   // (main.js moves them to a free spot at the edge of town)
// where they stand: Rimhaven's people at their spots, everyone else in a ring around the town square or campfire
{ const byHub = {}; for(const n of list) if(!n.at) (byHub[n.hub] = byHub[n.hub] || []).push(n);
  for(const [hid, arr] of Object.entries(byHub)){ const h = HUBS[hid], rad = (h.kind === "town" ? 4.9 : 2.4) * TS;
    arr.forEach((n, i) => { const a = i / arr.length * Math.PI * 2 - Math.PI / 2 + 0.3; n.x = h.x + Math.cos(a) * rad; n.z = h.z + Math.sin(a) * rad; }); }
  for(const n of list){ const h = HUBS[n.hub]; if(n.at){ n.x = h.x + n.at[0] * TS; n.z = h.z + n.at[1] * TS; } n.rot = Math.atan2(n.x - h.x, n.z - h.z) + (n.stable ? Math.PI : 0); } }
const HELLO = {quest: "Well met, traveller.", goods: "Potions and elixirs.", basic: "Potions for the road.", smith: "Weapons and armor.",
  aldric: "Rimhaven stands because heroes stand with it.", stable: "Riding lessons and mounts.", flight: "My drakes know every road in Rimfrost. Where to?", ship: "The sea is calm today. Ready to sail?", brenna: "Keep your blade sharp. The Ironclan never sleeps.", halvard: "Heroes from every people come through these gates. Rimhaven needs them all."};
export const NPCS = list.map(n => ({...n, role: n.stable ? "stable" : n.flight ? "flight" : n.ship ? "ship" : n.trains ? "trainer" : n.shop ? "vendor" : "quest", maxIl: n.city ? null : HUB_IL[n.hub] || 30,
  hello: HELLO[n.id] || (n.flight ? HELLO.flight : n.ship ? HELLO.ship : null) || (n.trains ? `I teach the ways of the ${CLASSES[n.trains].name}.` : n.shop ? HELLO[n.shop] : HELLO.quest)}));

// ---------------------------------------------------------------- quest items and things to pick up
export const QITEMS = {
  crabgrit: {name: "Shell Grit"}, seacharts: {name: "Stolen Sea Chart"}, saltcrate: {name: "Salvaged Cargo"}, sleekpelt: {name: "Sleek Panther Pelt"}, venomgland: {name: "Venom Gland"},
  wraithessence: {name: "Wraith Essence"}, wyvernplate: {name: "Wyvern Plate"}, voidcore: {name: "Void Core"}, dreadtome: {name: "Dread Tome"},
  grainsack: {name: "Sack of Grain"},
  boartusk: {name: "Large Boar Tusk"},
  patrolbadge: {name: "Patrol Badge"},
  spidersilk: {name: "Fine Spider Silk"},
  dewdrop: {name: "Glittering Dew"},
  wispglow: {name: "Wisp Light"},
  harp: {name: "The Lost Harp"},
  moonstone: {name: "Moonstone"},
  mushroom: {name: "Cave Mushroom"},
  tools: {name: "Dwarven Tools"},
  beetleshell: {name: "Beetle Shell"},
  supply: {name: "Supply Crate"},
  totem: {name: "Ancient Totem"},
  waterskin: {name: "Lost Waterskin"},
  bristlehair: {name: "Bristleboar Bristles"},
  venom: {name: "Scorpion Venom"},
  weaponcrate: {name: "Weapon Crate"},
  warbanner: {name: "The Raiders' War Banner"},
  trolltusk: {name: "Goblin Fang"},
  runestone: {name: "Runestone"},
  wispdust: {name: "Glimmering Sprite Dust"},
  gravename: {name: "Name Plaque"},
  magmacore: {name: "Magma Core"},
  pilgrimpack: {name: "Pilgrim's Pack"},
  graveflower: {name: "Gravebloom"},
  bonedust: {name: "Bone Meal"},
  plaguegland: {name: "Plague Gland"},
  gravegift: {name: "Grave Offering"},
  urn: {name: "Stolen Urn"},
  wolfpelt: {name: "Thick Wolf Pelt"},
  banditmap: {name: "Torn Bandit Map"},
  glowseed: {name: "Seed of Light"},
  moonfur: {name: "Moon-touched Fur"},
  kobcandle: {name: "Kobold Candle"},
  scoutreport: {name: "Scout's Report"}, thornroot: {name: "Thorn Root"}, druidcharm: {name: "Carved Moon Charm"}, craghide: {name: "Crag Boar Hide"},
  huntertrap: {name: "Hunter's Trap"}, caravancargo: {name: "Caravan Cargo"}, gravegoods: {name: "Grave Goods"}, plaguegland: {name: "Tainted Gland"},
  bearclaw: {name: "Ice Bear Claw"},
  jackalfang: {name: "Jackal Fang"},
  raiderbrand: {name: "Raider's Brand"},
  gravedust: {name: "Pinch of Gravedust"},
  boneamulet: {name: "Stolen Amulet"},
  ironorders: {name: "Torn Watch Orders"},
  offering: {name: "Stolen Offering"},
  obeliskshard: {name: "Obelisk Shard"},
  hagcharm: {name: "Hagga's Charm"},
  bellmetal: {name: "Bell Fragment"},
  emberpelt: {name: "Singed Hound Pelt"},
  pilgrimring: {name: "Pilgrim's Ring"},
  rimtusk: {name: "Rime Tusk"},
  krakkkey: {name: "The Foreman's Key Ring"},
  haggaeye: {name: "The Witch's Glass Eye"},
  ignarhammer: {name: "Ignar's Forge Hammer"},
  skrymerhorn: {name: "Skrymer's Ice Horn"},
  warplans: {name: "Ironclan War Plans"},
  golemheart: {name: "Sentinel Heart"},
  stoneheart: {name: "Gargoyle Heartstone"},
  spidervenom: {name: "Spider Venom Sac"},
  stolengoods: {name: "Stolen Goods"},
  shadowpelt: {name: "Shadow Wolf Pelt"},
  talisman: {name: "Druid Talisman"},
  beargrease: {name: "Bear Grease"},
  kcandle: {name: "Kobold Candle"},
  golemgrit: {name: "Golem Grit"},
  raidermap: {name: "Raider's Map"},
  plaguesample: {name: "Plague Sample"},
  familyring: {name: "Family Ring"},
  goblintotem: {name: "Goblin Totem"},
  houndfang: {name: "Ash Hound Fang"},
  frostpelt: {name: "Frost Wolf Pelt"},
  icecore: {name: "Ice Golem Core"},
  copper: {name: "Copper Ore"},
  iron: {name: "Iron Ore"},
  goldore: {name: "Gold Ore"},
  obsidian: {name: "Obsidian"},
  rimkr: {name: "Rime Crystal"},
  ang: {name: "Meadow Bloom"},
  silver: {name: "Silverweed"},
  drake: {name: "Dragon's Eye"},
  fireflower: {name: "Fire Bloom"},
  iceflower: {name: "Ice Bloom"},
  moonbloom: {name: "Moonbloom"}
};
// objects in the world you can pick up for quests: what they look like, the item, which zone, how many (far/d: at least d units from that town)
export const QOBJECTS = [
  {kind: "sack", item: "grainsack", name: "Sack of Grain", zone: "frostang", count: 9},
  {kind: "badge", item: "patrolbadge", name: "Patrol Badge", zone: "skugg", count: 7},
  {kind: "glow", item: "dewdrop", name: "Glittering Dew", zone: "silver", count: 9},
  {kind: "chest", item: "harp", name: "The Lost Harp", zone: "silver", count: 3, far: "lovhem", d: 44.8},
  {kind: "crystal", item: "moonstone", name: "Moonstone", zone: "manskog", count: 9},
  {kind: "mushroom", item: "mushroom", name: "Cave Mushroom", zone: "koppar", count: 10},
  {kind: "crate", item: "supply", name: "Supply Crate", zone: "snodal", count: 8},
  {kind: "totem", item: "totem", name: "Ancient Totem", zone: "rod", count: 6},
  {kind: "sack", item: "waterskin", name: "Lost Waterskin", zone: "rod", count: 8},
  {kind: "crate", item: "weaponcrate", name: "Weapon Crate", zone: "damm", count: 8},
  {kind: "stone", item: "runestone", name: "Runestone", zone: "jarn", count: 8},
  {kind: "stone", item: "gravename", name: "Name Plaque", zone: "dimma", count: 8},
  {kind: "sack", item: "pilgrimpack", name: "Pilgrim's Pack", zone: "frost", count: 8},
  {kind: "glow", item: "graveflower", name: "Gravebloom", zone: "gravmark", count: 9},
  {kind: "chest", item: "gravegift", name: "Grave Offering", zone: "gravmark", count: 7},
  {kind: "crate", item: "urn", name: "Stolen Urn", zone: "benfalt", count: 8},
  {kind: "herb", item: "ang", name: "Meadow Bloom", zone: "frostang", count: 9, color: "#f2e86b"},
  {kind: "ore", item: "copper", name: "Copper Ore", zone: "frostang", count: 9, color: "#c7743d"},
  {kind: "ore", item: "copper", name: "Copper Ore", zone: "silver", count: 9, color: "#c7743d"},
  {kind: "herb", item: "silver", name: "Silverweed", zone: "manskog", count: 9, color: "#cfe3ea"},
  {kind: "ore", item: "copper", name: "Copper Ore", zone: "koppar", count: 9, color: "#c7743d"},
  {kind: "ore", item: "iron", name: "Iron Ore", zone: "snodal", count: 9, color: "#a6a9b0"},
  {kind: "ore", item: "iron", name: "Iron Ore", zone: "jarn", count: 9, color: "#a6a9b0"},
  {kind: "ore", item: "goldore", name: "Gold Ore", zone: "jarn", count: 9, color: "#f0c64a"},
  {kind: "herb", item: "drake", name: "Dragon's Eye", zone: "dimma", count: 9, color: "#e0483e"},
  {kind: "ore", item: "obsidian", name: "Obsidian", zone: "aska", count: 9, color: "#7a55a8"},
  {kind: "herb", item: "fireflower", name: "Fire Bloom", zone: "aska", count: 9, color: "#ff6a2a"},
  {kind: "ore", item: "rimkr", name: "Rime Crystal", zone: "frost", count: 9, color: "#bfeaff"},
  {kind: "herb", item: "iceflower", name: "Ice Bloom", zone: "frost", count: 9, color: "#9fe0ff"},
  // more herbs and ore veins, so every zone has something to gather
  {kind: "herb", item: "ang", name: "Meadow Bloom", zone: "silver", count: 8, color: "#f2e86b"},
  {kind: "herb", item: "ang", name: "Meadow Bloom", zone: "koppar", count: 8, color: "#f2e86b"},
  {kind: "herb", item: "ang", name: "Meadow Bloom", zone: "rod", count: 9, color: "#f2e86b"},
  {kind: "ore", item: "copper", name: "Copper Ore", zone: "rod", count: 9, color: "#c7743d"},
  {kind: "herb", item: "ang", name: "Meadow Bloom", zone: "gravmark", count: 9, color: "#f2e86b"},
  {kind: "ore", item: "copper", name: "Copper Ore", zone: "gravmark", count: 9, color: "#c7743d"},
  {kind: "herb", item: "silver", name: "Silverweed", zone: "skugg", count: 8, color: "#cfe3ea"},
  {kind: "ore", item: "iron", name: "Iron Ore", zone: "skugg", count: 8, color: "#a6a9b0"},
  {kind: "ore", item: "iron", name: "Iron Ore", zone: "manskog", count: 8, color: "#a6a9b0"},
  {kind: "herb", item: "silver", name: "Silverweed", zone: "snodal", count: 8, color: "#cfe3ea"},
  {kind: "herb", item: "silver", name: "Silverweed", zone: "damm", count: 8, color: "#cfe3ea"},
  {kind: "ore", item: "iron", name: "Iron Ore", zone: "damm", count: 8, color: "#a6a9b0"},
  {kind: "herb", item: "silver", name: "Silverweed", zone: "benfalt", count: 8, color: "#cfe3ea"},
  {kind: "ore", item: "iron", name: "Iron Ore", zone: "benfalt", count: 8, color: "#a6a9b0"},
  {kind: "herb", item: "silver", name: "Silverweed", zone: "jarn", count: 8, color: "#cfe3ea"},
  {kind: "ore", item: "goldore", name: "Gold Ore", zone: "dimma", count: 8, color: "#f0c64a"},
  // Moonbloom: only blooms at night (night: true)
  {kind: "herb", item: "moonbloom", name: "Moonbloom", zone: "jarn", count: 7, color: "#c8d8ff", night: true},
  {kind: "herb", item: "moonbloom", name: "Moonbloom", zone: "manskog", count: 6, color: "#c8d8ff", night: true},
  {kind: "herb", item: "moonbloom", name: "Moonbloom", zone: "benfalt", count: 6, color: "#c8d8ff", night: true},
  {kind: "herb", item: "moonbloom", name: "Moonbloom", zone: "dimma", count: 6, color: "#c8d8ff", night: true},
  {kind: "crate", item: "saltcrate", name: "Salvaged Cargo", zone: "saltwind", count: 9}
];
// gathering: herbs need Herbalism and ore veins need Mining, at least this skill (skills go from 1 to 150)
export const GATHER = {
  copper: {skill: "mining", req: 1}, iron: {skill: "mining", req: 15}, goldore: {skill: "mining", req: 40}, obsidian: {skill: "mining", req: 80}, rimkr: {skill: "mining", req: 110},
  ang: {skill: "herb", req: 1}, moonbloom: {skill: "herb", req: 20}, silver: {skill: "herb", req: 15}, drake: {skill: "herb", req: 55}, fireflower: {skill: "herb", req: 80}, iceflower: {skill: "herb", req: 110}
};
export const PROF = {mining: "Mining", herb: "Herbalism"};
export const PROF_MAX = 150;

// ---------------------------------------------------------------- quests (all of Rimfrost 1's)
// obj: ["kill", monster, n] · ["loot", item, n, monster, chance] · ["collect", item, n] (pick up in the world) · ["explore", place, 1]
// to: who you hand it in to. req: quests you must finish first. items: extra rewards. pick: choose one of three pieces of equipment of that quality.
export const QUESTS = [
  {id: "h1", npc: "edda", lvl: 1, name: "The Wolf Plague", text: "The wolves of the Frost Meadows have grown bold and are attacking our sheep. Kill 6 gray wolves.", obj: [["kill", "wolf", 6]]},
  {id: "h2", npc: "linnea", lvl: 1, name: "Meadow Blooms", text: "I need meadow blooms for my potions. They glow yellow in the grass. Pick 5.", obj: [["collect", "ang", 5]], items: {potHp: 2}},
  {id: "h3", npc: "bror", lvl: 2, name: "Copper for the Forge", text: "My forge has gone cold. Mine 5 copper ore from the brown veins.", obj: [["collect", "copper", 5]]},
  {id: "h4", npc: "edda", lvl: 3, req: ["h1"], name: "The Stolen Grain", text: "Barn thieves have stolen our grain and hidden the sacks out on the meadows. Bring back 6 sacks.", obj: [["collect", "grainsack", 6]]},
  {id: "h5", npc: "olle", lvl: 3, name: "Tusks for Knife Handles", text: "The big wild boars have tusks that make fine knife handles. Bring me 6 large boar tusks.", obj: [["loot", "boartusk", 6, "boar", 0.6]]},
  {id: "h6", npc: "edda", lvl: 5, req: ["h4"], name: "Old Gray", text: "An old white wolf leads the pack. They call it Old Gray, and it roams the far edge of the meadows. Bring it down.", obj: [["kill", "oldgray", 1]], mult: 1.5},
  {id: "h7", npc: "edda", lvl: 5, req: ["h6"], to: "holger", name: "A Message for the Forester", text: "Holger the Forester in Shadowwood, east of the village, needs help. Go to his cabin and tell him I sent you.", obj: [], mult: 0.4},
  {id: "h8", npc: "holger", lvl: 5, req: ["h7"], name: "The Spider Nest", text: "The forest is crawling with spiders. Kill 10 forest spiders before they reach the road.", obj: [["kill", "spider", 10]]},
  {id: "h9", npc: "holger", lvl: 6, name: "The Missing Patrol", text: "A patrol vanished in the forest. Find their patrol badges so the families can be told. Find 5.", obj: [["collect", "patrolbadge", 5]]},
  {id: "h10", npc: "holger", lvl: 7, req: ["h8"], to: "linnea", name: "Silk for Linnea", text: "Linnea in Frostwick makes bandages from fine spider silk. Gather 8 and take them to her.", obj: [["loot", "spidersilk", 8, "spider", 0.5]]},
  {id: "h11", npc: "holger", lvl: 7, req: ["h8"], name: "The Bandits", text: "Bandits have made camp deep in the forest to the southwest. Kill 8.", obj: [["kill", "bandit", 8]]},
  {id: "h12", npc: "holger", lvl: 9, req: ["h11"], name: "Chieftain Grimm", text: "The bandit leader Grimm is dangerous. Beware his Whirling Slash. Defeat him.", obj: [["kill", "leader", 1]], mult: 2, items: {potHp2: 2}},
  {id: "h13", npc: "holger", lvl: 10, req: ["h12"], to: "halvard", name: "Onward to Rimhaven", text: "You have outgrown the forest. Commander Halvard in Rimhaven, the great city in the mountains, needs heroes. Go there.", obj: [], mult: 0.4},
  {id: "e1", npc: "ilsa", lvl: 1, name: "The Foxes", text: "The forest foxes have started hunting near Leafhome. Drive them off – kill 6.", obj: [["kill", "lynx", 6]]},
  {id: "e2", npc: "faelin", lvl: 1, name: "Morning Dew", text: "Glittering dew gathers on the leaves of the grove. I need 6 drops for a potion.", obj: [["collect", "dewdrop", 6]], items: {potHp: 2}},
  {id: "e3", npc: "elvar", lvl: 2, name: "Copper for Elven Smithing", text: "Even elves need metal. Mine 4 copper ore for me.", obj: [["collect", "copper", 4]]},
  {id: "e4", npc: "ilsa", lvl: 3, req: ["e1"], name: "The Thorns Creep Closer", text: "Thorn creepers are choking the young trees. Kill 8.", obj: [["kill", "thorn", 8]]},
  {id: "e5", npc: "faelin", lvl: 4, req: ["e2"], name: "Light of the Wisps", text: "The will-o'-wisps carry a light that heals. Capture 5 wisp lights.", obj: [["loot", "wispglow", 5, "wisplight", 0.7]]},
  {id: "e6", npc: "mirel", lvl: 4, name: "The Lost Harp", text: "My sister dropped her harp when the will-o'-wisps chased her. It lies somewhere far out in the grove.", obj: [["collect", "harp", 1]], mult: 1.2},
  {id: "e7", npc: "ilsa", lvl: 5, req: ["e4"], to: "lyra", name: "To Moonglade", text: "Lyra the Scout in Moonwood to the south has asked for help. Travel to her camp.", obj: [], mult: 0.4},
  {id: "e8", npc: "lyra", lvl: 5, req: ["e7"], name: "The Shadow Wolves", text: "Shadow wolves hunt in the moonlight. Kill 8.", obj: [["kill", "shadewolf", 8]]},
  {id: "e9", npc: "lyra", lvl: 6, name: "Lost Brothers", text: "Some druids have lost their minds and attack everyone. We cannot save them. Bring down 6.", obj: [["kill", "lostdruid", 6]]},
  {id: "e10", npc: "lyra", lvl: 7, name: "Moonstones", text: "Moonstones light up the forest at night. Gather 6 before the shadows take them.", obj: [["collect", "moonstone", 6]]},
  {id: "e11", npc: "lyra", lvl: 8, to: "faelin", name: "Silverweed for Faelin", text: "Faelin in Leafhome needs silverweed. Pick 5 and take them to him.", obj: [["collect", "silver", 5]]},
  {id: "e12", npc: "lyra", lvl: 9, req: ["e9"], name: "Morvel the Nightwatcher", text: "Behind the madness stands Morvel the Nightwatcher. Beware his Shadow Wave. Defeat him.", obj: [["kill", "morvel", 1]], mult: 2, items: {potHp2: 2}},
  {id: "e13", npc: "lyra", lvl: 10, req: ["e12"], to: "halvard", name: "The Road to Rimhaven", text: "Commander Halvard in Rimhaven is gathering heroes from every people. Go there.", obj: [], mult: 0.4},
  {id: "d1", npc: "hjalmar", lvl: 1, name: "The Crag Boars", text: "The crag boars are rooting up the mine road. Kill 6.", obj: [["kill", "rocksvin", 6]]},
  {id: "d2", npc: "torvald", lvl: 1, name: "The First Ore", text: "Every dwarf starts with copper. Mine 6 copper ore.", obj: [["collect", "copper", 6]]},
  {id: "d3", npc: "hjalmar", lvl: 2, req: ["d1"], name: "Kobolds in the Mine", text: "Cave kobolds have moved into the mines. Throw them out – kill 8.", obj: [["kill", "kobold", 8]]},
  {id: "d4", npc: "ingrid", lvl: 3, name: "Mushrooms for the Ale", text: "My finest ale needs cave mushrooms. Gather 7.", obj: [["collect", "mushroom", 7]], items: {potHp: 2}},
  {id: "d5", npc: "torvald", lvl: 4, req: ["d2"], name: "Stolen Tools", text: "The kobolds stole our tools. Take back 5.", obj: [["loot", "tools", 5, "kobold", 0.5]]},
  {id: "d6", npc: "bodil", lvl: 4, name: "Beetle Shell", text: "Stone beetle shells make fine shields. Bring me 6.", obj: [["loot", "beetleshell", 6, "beetle", 0.6]]},
  {id: "d7", npc: "hjalmar", lvl: 5, req: ["d3"], to: "sune", name: "A Message for Snow Cabin", text: "Sune the Hunter in Snowvale to the south needs a strong arm. Go to Snow Cabin.", obj: [], mult: 0.4},
  {id: "d8", npc: "sune", lvl: 5, req: ["d7"], name: "The Ice Bears", text: "There are far too many ice bears. Bring down 6.", obj: [["kill", "icebear", 6]]},
  {id: "d9", npc: "sune", lvl: 6, name: "Frozen Supplies", text: "The blizzard scattered our supply crates across the vale. Recover 5.", obj: [["collect", "supply", 5]]},
  {id: "d10", npc: "sune", lvl: 7, req: ["d8"], name: "The Frost Kobolds", text: "Frost kobolds are raiding the traps. Kill 10.", obj: [["kill", "frostkobold", 10]]},
  {id: "d11", npc: "sune", lvl: 8, to: "torvald", name: "Iron for Torvald", text: "Torvald in Mountdale wants iron. Mine 5 iron ore and take it to him.", obj: [["collect", "iron", 5]]},
  {id: "d12", npc: "sune", lvl: 9, req: ["d10"], name: "Snorre the Kobold King", text: "Snorre the Kobold King leads them. Beware his Avalanche. Defeat him.", obj: [["kill", "snorre", 1]], mult: 2, items: {potHp2: 2}},
  {id: "d13", npc: "sune", lvl: 10, req: ["d12"], to: "halvard", name: "Down to Rimhaven", text: "Commander Halvard in Rimhaven needs dwarves like you. Go there.", obj: [], mult: 0.4},
  {id: "o1", npc: "ragna", lvl: 1, name: "The Jackals", text: "The jackals are stealing meat from the camp. Kill 6.", obj: [["kill", "jackal", 6]]},
  {id: "o2", npc: "urk", lvl: 1, name: "Spirit Totems", text: "Our ancestors' totems stand out on the plains. Bring 4 so I can awaken the spirits.", obj: [["collect", "totem", 4]], items: {potHp: 2}},
  {id: "o3", npc: "grosh", lvl: 2, name: "Bristleboar Bristles", text: "Bristleboar bristles make good fletching for arrows. Bring me 6.", obj: [["loot", "bristlehair", 6, "bristle", 0.6]]},
  {id: "o4", npc: "ragna", lvl: 3, req: ["o1"], name: "The Scorpion Menace", text: "Scorpions have stung two of our hunters. Kill 8.", obj: [["kill", "scorpion", 8]]},
  {id: "o5", npc: "urk", lvl: 4, req: ["o2"], name: "Scorpion Venom", text: "Venom can become medicine in the right hands. Gather 5 venom sacs.", obj: [["loot", "venom", 5, "scorpion", 0.5]]},
  {id: "o6", npc: "zaga", lvl: 4, name: "Lost Waterskins", text: "A caravan lost its waterskins in the storm. Find 5 out on the plains.", obj: [["collect", "waterskin", 5]]},
  {id: "o7", npc: "ragna", lvl: 5, req: ["o4"], to: "kruk", name: "To Canyon Camp", text: "Kruk the Tracker in Dust Canyon to the east needs warriors. Go to his camp.", obj: [], mult: 0.4},
  {id: "o8", npc: "kruk", lvl: 5, req: ["o7"], name: "Raiders in the Canyon", text: "Canyon raiders attack anything that moves. Kill 8.", obj: [["kill", "raider", 8]]},
  {id: "o9", npc: "kruk", lvl: 6, name: "Stolen Weapons", text: "The raiders have hidden stolen weapon crates in the canyon. Recover 5.", obj: [["collect", "weaponcrate", 5]]},
  {id: "o10", npc: "kruk", lvl: 7, req: ["o8"], name: "The Sand Golems", text: "Something has awakened the sand golems. Smash 8.", obj: [["kill", "sandgolem", 8]]},
  {id: "o11", npc: "kruk", lvl: 8, name: "The War Banner", text: "The raiders carry a war banner that shows whom they serve. Take it from one of them.", obj: [["loot", "warbanner", 1, "raider", 0.25]]},
  {id: "o12", npc: "kruk", lvl: 9, req: ["o10"], name: "Warlord Garuk", text: "The banner bears Garuk's mark. Beware his War Stomp. Defeat him.", obj: [["kill", "garuk", 1]], mult: 2, items: {potHp2: 2}},
  {id: "o13", npc: "kruk", lvl: 10, req: ["o12"], to: "halvard", name: "To Rimhaven", text: "Commander Halvard in Rimhaven is gathering strong warriors. Go there.", obj: [], mult: 0.4},
  {id: "u1", npc: "morten", lvl: 1, name: "Rats in the Crypts", text: "The grave rats gnaw on everything, even us. Kill 6 before they breed any further.", obj: [["kill", "rat", 6]]},
  {id: "u2", npc: "hilde", lvl: 1, name: "Graveblooms", text: "Pale graveblooms grow where the dead rest. Pick 6 for me – they hold our bodies together.", obj: [["collect", "graveflower", 6]], items: {potHp: 2}},
  {id: "u3", npc: "knota", lvl: 2, name: "Bone Meal", text: "Skeletons that wander without will yield the finest bone meal for my forge. Bring me 5 handfuls.", obj: [["loot", "bonedust", 5, "shambler", 0.6]]},
  {id: "u4", npc: "morten", lvl: 3, req: ["u1"], name: "The Wanderers", text: "Not all who awoke regained their minds. Grant the shambling skeletons peace – bring down 8.", obj: [["kill", "shambler", 8]]},
  {id: "u5", npc: "hilde", lvl: 4, req: ["u2"], name: "Source of the Plague", text: "The plague wolves are spreading the sickness. Cut out 5 plague glands so I can brew a cure.", obj: [["loot", "plaguegland", 5, "plaguewolf", 0.5]]},
  {id: "u6", npc: "sorgsen", lvl: 4, name: "Lost Grave Offerings", text: "Offerings laid in the graves have been scattered across the land. Find 5 and bring them back.", obj: [["collect", "gravegift", 5]]},
  {id: "u7", npc: "morten", lvl: 5, req: ["u4"], to: "ulvar", name: "A Message for Bonewatch", text: "Ulvar the Keeper on the Bonefields to the east needs help. Go to his camp.", obj: [], mult: 0.4},
  {id: "u8", npc: "ulvar", lvl: 5, req: ["u7"], name: "The Grave Robbers", text: "Living grave robbers are digging up our dead. Drive them off – kill 8.", obj: [["kill", "robber", 8]]},
  {id: "u9", npc: "ulvar", lvl: 6, name: "Stolen Urns", text: "The robbers have hidden stolen urns out on the fields. Bring back 5.", obj: [["collect", "urn", 5]]},
  {id: "u10", npc: "ulvar", lvl: 7, req: ["u8"], name: "The Bone Guardians", text: "Someone has awakened the old bone guardians and turned them against us. Smash 8.", obj: [["kill", "boneguard", 8]]},
  {id: "u11", npc: "ulvar", lvl: 8, name: "The Plague Bears", text: "The plague has reached the bears. They are sick and dangerous – bring down 6.", obj: [["kill", "plaguebear", 6]]},
  {id: "u12", npc: "ulvar", lvl: 9, req: ["u10"], name: "Vex the Necromancer", text: "Behind it all stands Vex the Necromancer in the southeast. Beware his Death Wave. Defeat him.", obj: [["kill", "vex", 1]], mult: 2, items: {potHp2: 2}},
  {id: "u13", npc: "ulvar", lvl: 10, req: ["u12"], to: "halvard", name: "The Road to Rimhaven", text: "Commander Halvard in Rimhaven welcomes all who can fight, even us undead. Go there.", obj: [], mult: 0.4},
  {id: "j1", npc: "halvard", lvl: 10, name: "Goblins of Iron Ridge", text: "Goblins from the mountains are plundering our caravans. Kill 10.", obj: [["kill", "troll", 10]]},
  {id: "j2", npc: "halvard", lvl: 11, name: "Iron for the Hold", text: "The city needs iron for new gates. Mine 6 iron ore.", obj: [["collect", "iron", 6]]},
  {id: "j3", npc: "arvid", lvl: 12, req: ["j1"], name: "Goblin Fangs", text: "Goblin fangs fetch a high price in the south. Get me 6.", obj: [["loot", "trolltusk", 6, "troll", 0.5]]},
  {id: "j4", npc: "halvard", lvl: 13, req: ["j1"], name: "Hearts of Stone", text: "Stone golems have awakened in the mountains. Smash 8.", obj: [["kill", "golem", 8]]},
  {id: "j5", npc: "halvard", lvl: 13, name: "The Runestones", text: "Ancient runestones lie scattered across the mountains. Bring 5 so our scholars can decipher them.", obj: [["collect", "runestone", 5]]},
  {id: "j6", npc: "arvid", lvl: 14, name: "Gold in the Mountain", text: "There is gold in Iron Ridge. Mine 4 gold ore.", obj: [["collect", "goldore", 4]]},
  {id: "j7", npc: "halvard", lvl: 15, req: ["j4"], to: "sigvard", name: "Down into the Mist", text: "Sigvard the Witch Hunter at Marshwatch to the south needs reinforcements. Go there.", obj: [], mult: 0.4},
  {id: "s1", npc: "sigvard", lvl: 15, name: "Creatures of the Mist", text: "Marsh ghouls are rising from the mire. Kill 10.", obj: [["kill", "ghoul", 10]]},
  {id: "s2", npc: "sigvard", lvl: 16, name: "Dragon's Eye", text: "Dragon's Eye grows in the marsh. Pick 6.", obj: [["collect", "drake", 6]]},
  {id: "s3", npc: "mora", lvl: 17, name: "Glimmering Dust", text: "The mist sprites' dust glows in the dark. Gather 6 for me.", obj: [["loot", "wispdust", 6, "wisp", 0.6]]},
  {id: "s4", npc: "sigvard", lvl: 17, name: "Names of the Dead", text: "The graves in the marsh bear name plaques. Bring 5 so that we may remember them.", obj: [["collect", "gravename", 5]]},
  {id: "s5", npc: "sigvard", lvl: 18, req: ["s1"], name: "The Mist Sprites", text: "The mist sprites lead travellers astray. Snuff out 8.", obj: [["kill", "wisp", 8]]},
  {id: "s6", npc: "sigvard", lvl: 19, req: ["s5"], name: "The Draug King", text: "The Draug King has awakened in his crypt in the far south. Beware his Grave Strike. Defeat him.", obj: [["kill", "boss", 1]], mult: 2.5},
  {id: "s7", npc: "sigvard", lvl: 20, req: ["s6"], to: "runa", name: "To Ashwatch", text: "Runa the Warden at Ashwatch in the northeast needs you now. Go there.", obj: [], mult: 0.4},
  {id: "a1", npc: "runa", lvl: 20, name: "The Ash Hounds", text: "The ash hounds hunt in packs on the Ashfields. Kill 10.", obj: [["kill", "hound", 10]]},
  {id: "a2", npc: "runa", lvl: 21, name: "Black Glass", text: "We need obsidian for new weapons. Mine 6.", obj: [["collect", "obsidian", 6]]},
  {id: "a3", npc: "runa", lvl: 22, req: ["a1"], name: "Embers in the Night", text: "Ember spirits are hurling fire at our scouts. Snuff out 8.", obj: [["kill", "elemental", 8]]},
  {id: "a4", npc: "siv", lvl: 23, name: "Fire Blooms", text: "The fire bloom grows amid the lava. Pick 6.", obj: [["collect", "fireflower", 6]]},
  {id: "a5", npc: "runa", lvl: 23, req: ["a3"], name: "Magma Cores", text: "The ember spirits carry magma cores we can forge with. Gather 5.", obj: [["loot", "magmacore", 5, "elemental", 0.5]]},
  {id: "a6", npc: "runa", lvl: 24, req: ["a3"], name: "The Magma Lord", text: "The Magma Lord rules in the far north. Beware his Lava Eruption. Defeat him.", obj: [["kill", "magma", 1]], mult: 2.5, items: {potHp3: 2}},
  {id: "a7", npc: "runa", lvl: 25, req: ["a6"], to: "hedda", name: "To Icegate", text: "Hedda the Icewarden at Icegate in the east awaits you.", obj: [], mult: 0.4},
  {id: "f1", npc: "hedda", lvl: 25, name: "Wolves in the Snow", text: "The frost wolves here are bigger than anything you have ever seen. Kill 10.", obj: [["kill", "frostwolf", 10]]},
  {id: "f2", npc: "hedda", lvl: 26, name: "Living Ice", text: "Ice golems roam the glacier. Smash 8.", obj: [["kill", "icegolem", 8]]},
  {id: "f3", npc: "frode", lvl: 26, name: "Frozen Pilgrims", text: "Pilgrims froze to death on their way to the giant's throne. Recover 5 of their packs for their families.", obj: [["collect", "pilgrimpack", 5]]},
  {id: "f4", npc: "hedda", lvl: 27, name: "Rime Crystals", text: "Rime crystal makes the strongest weapons. Mine 5.", obj: [["collect", "rimkr", 5]]},
  {id: "f5", npc: "hedda", lvl: 27, req: ["f2"], name: "The Rime Trolls", text: "The rime trolls guard the road to the giant's throne. Kill 10.", obj: [["kill", "rimtroll", 10]]},
  {id: "f6", npc: "frode", lvl: 28, name: "Ice Blooms", text: "Ice blooms make the strongest potions. Pick 6.", obj: [["collect", "iceflower", 6]]},
  {id: "f7", npc: "hedda", lvl: 29, req: ["f5"], name: "Hrimgar the Ice Giant", text: "Hrimgar sits upon his throne in the heart of Frostcrown. Beware his Glacier Crush. Defeat him and free the land.", obj: [["kill", "giant", 1]], mult: 3},
  {id: "z1", npc: "olle", lvl: 2, name: "The Silent Windmill", text: "Old Aldric's windmill east of the village has stopped turning, and nobody has seen him for days. Walk out to the Old Windmill and take a look.", obj: [["explore", "windmill", 1]], n: 1},
  {id: "z2", npc: "edda", lvl: 2, name: "Signs of the Pack", text: "The sheep were found torn up near Wolf Hill, in the southwest. Go and see what is going on out there.", obj: [["explore", "wolfhill", 1]], n: 1},
  {id: "z3", npc: "edda", lvl: 3, req: ["z2"], name: "Thinning the Pack", text: "It is as I feared: the wolves have made a den on Wolf Hill. Kill 8 of them before winter.", obj: [["kill", "wolf", 8]], n: 1},
  {id: "z4", npc: "edda", lvl: 4, req: ["z3"], to: "bror", name: "A Token for the Smith", text: "Bror has been asking after wolf pelts for a new batch of armor. Take this pelt strap to him and tell him there are more to be had.", obj: [], mult: 0.4, n: 1},
  {id: "z5", npc: "bror", lvl: 4, req: ["z4"], name: "Pelts for the Forge", text: "Good, good. I need 5 thick pelts to line the armor. Wolves have them, and they are not shy about defending them. Do this for me and I will make it worth your while.", obj: [["loot", "wolfpelt", 5, "wolf", 0.5]], mult: 1.6, pick: {q: 2}, n: 1},
  {id: "z6", npc: "holger", lvl: 6, name: "The Hunter's Cairn", text: "There is a stone cairn in the forest where hunters leave a trinket before a long trip. Something is wrong out there: birds have gone quiet. Go and look.", obj: [["explore", "hunterscairn", 1]], n: 1},
  {id: "z7", npc: "holger", lvl: 7, req: ["z6"], name: "Scout Reports", text: "Bandit scouts watch the road from the cairn and send reports back to their camp. Bring me 5 of their reports.", obj: [["loot", "scoutreport", 5, "bandit", 0.5]], n: 1},
  {id: "z8", npc: "holger", lvl: 8, req: ["z7"], name: "The Bandits' Plans", text: "One of the scouts carries a map of the road with marked ambush spots. Find it.", obj: [["loot", "banditmap", 1, "bandit", 0.25]], n: 1},
  {id: "z9", npc: "holger", lvl: 9, req: ["z8"], name: "Webs on the Road", text: "With the map I can warn the caravans. But the spiders have taken over half the road meanwhile. Clear out 12 of them, and the road is yours to use.", obj: [["kill", "spider", 12]], mult: 2, pick: {q: 3}, n: 1},
  {id: "z10", npc: "ilsa", lvl: 2, name: "The Whispering Stones", text: "The old stones north of the grove are said to speak at dawn. The elders hear nothing now. Go to the Whispering Stones and listen.", obj: [["explore", "stones", 1]], n: 1},
  {id: "z11", npc: "faelin", lvl: 3, name: "Thorn Roots", text: "The thorn creepers grow back from their roots. Bring me 6 roots, and I can brew a salve that stops them.", obj: [["loot", "thornroot", 6, "thorn", 0.55]], n: 1},
  {id: "z12", npc: "faelin", lvl: 4, req: ["z11"], name: "Seeds of Light", text: "The will-o'-wisps carry seeds of light that make the soil healthy again. Gather 5 from them.", obj: [["loot", "glowseed", 5, "wisplight", 0.5]], n: 1},
  {id: "z13", npc: "mirel", lvl: 4, req: ["z12"], to: "ilsa", name: "Tidings for Ilsa", text: "The seeds are enough to start the healing. Carry this word to Ilsa, so she can tell the council.", obj: [], mult: 0.4, n: 1},
  {id: "z14", npc: "ilsa", lvl: 5, req: ["z13"], name: "The Fox Pack", text: "With the soil healing, the forest foxes are returning too, and they are bolder than before. Hunt 8 of them to keep the balance.", obj: [["kill", "lynx", 8]], mult: 1.6, pick: {q: 2}, n: 1},
  {id: "z15", npc: "lyra", lvl: 6, name: "The Moon Well", text: "The Moon Well in the heart of the wood has gone dark. Go there and find out why.", obj: [["explore", "moonwell", 1]], n: 1},
  {id: "z16", npc: "lyra", lvl: 7, req: ["z15"], name: "Charms of the Lost", text: "Each lost druid wears a carved charm from the Moon Well. Bring me 5, and the well can be cleansed.", obj: [["loot", "druidcharm", 5, "lostdruid", 0.5]], n: 1},
  {id: "z17", npc: "lyra", lvl: 8, req: ["z16"], name: "Moon-touched Fur", text: "The shadow wolves shed fur that glows under the moon, and it can be used to relight the well. Bring me 5 tufts.", obj: [["loot", "moonfur", 5, "shadewolf", 0.5]], n: 1},
  {id: "z18", npc: "lyra", lvl: 9, req: ["z17"], name: "Shadows in the Moonwood", text: "The well glows again, but the shadow wolves keep dimming it. End the threat: kill 12 of them.", obj: [["kill", "shadewolf", 12]], mult: 2, pick: {q: 3}, n: 1},
  {id: "z19", npc: "hjalmar", lvl: 2, name: "The Abandoned Shaft", text: "A shaft north of the hold was sealed years ago. Last night there were lights inside. Go to the Abandoned Shaft and see who is down there.", obj: [["explore", "oldshaft", 1]], n: 1},
  {id: "z20", npc: "torvald", lvl: 3, name: "Crag Boar Hides", text: "The forge bellows are worn through. Crag boar hide is the only leather that can take the heat. Bring me 5.", obj: [["loot", "craghide", 5, "rocksvin", 0.5]], n: 1},
  {id: "z21", npc: "torvald", lvl: 4, req: ["z20"], name: "Tallow for the Hold", text: "Kobolds steal candles and tallow from us. Take it back: 6 candles from their camps.", obj: [["loot", "kobcandle", 6, "kobold", 0.55]], n: 1},
  {id: "z22", npc: "ingrid", lvl: 4, req: ["z21"], to: "hjalmar", name: "Word for the Elder", text: "Torvald wants the Elder to know the kobolds are getting bolder. Take this message to Hjalmar.", obj: [], mult: 0.4, n: 1},
  {id: "z23", npc: "hjalmar", lvl: 5, req: ["z22"], name: "Shell Cracker", text: "The stone beetles are undermining the walls. Crack 10 of them, and I will see you rewarded.", obj: [["kill", "beetle", 10]], mult: 1.6, pick: {q: 2}, n: 1},
  {id: "z24", npc: "sune", lvl: 6, name: "The Frozen Falls", text: "The Frozen Falls are the only source of clean water in the valley, and the ice has stopped moving. Go and see what is blocking it.", obj: [["explore", "frozenfalls", 1]], n: 1},
  {id: "z25", npc: "sune", lvl: 7, req: ["z24"], name: "Stolen Traps", text: "The frost kobolds have taken my traps from the falls. Get them back: 5 traps.", obj: [["loot", "huntertrap", 5, "frostkobold", 0.5]], n: 1},
  {id: "z26", npc: "sune", lvl: 8, req: ["z25"], name: "Claws of the Ice Bear", text: "Ice bears stalk the pass. Their claws are strong enough to cut ice. Bring me 4, and we can free the falls.", obj: [["loot", "bearclaw", 4, "icebear", 0.45]], n: 1},
  {id: "z27", npc: "sune", lvl: 9, req: ["z26"], name: "The Bear Menace", text: "The falls are free, but the bears will return to them. Kill 10 of them to keep the valley safe.", obj: [["kill", "icebear", 10]], mult: 2, pick: {q: 3}, n: 1},
  {id: "z28", npc: "ragna", lvl: 2, name: "Bleached Skull Rock", text: "Hunters go missing near Bleached Skull Rock to the south. Go there and see what draws them.", obj: [["explore", "skullrock", 1]], n: 1},
  {id: "z29", npc: "urk", lvl: 3, name: "Thinning the Jackals", text: "The jackals have grown fat on stray cattle. Kill 8 of them.", obj: [["kill", "jackal", 8]], n: 1},
  {id: "z30", npc: "urk", lvl: 4, req: ["z29"], name: "Jackal Fangs", text: "A fang on a string is a mark of a hunter. Bring me 6 jackal fangs and I will make you a necklace.", obj: [["loot", "jackalfang", 6, "jackal", 0.55]], n: 1},
  {id: "z31", npc: "grosh", lvl: 4, req: ["z30"], to: "ragna", name: "A Trophy for Ragna", text: "Urk made a trophy from the fangs. Bring it to Ragna so she can see you are ready for harder work.", obj: [], mult: 0.4, n: 1},
  {id: "z32", npc: "ragna", lvl: 5, req: ["z31"], name: "Sting of the Plains", text: "Scorpions are nesting in the camp's old well. Kill 10 of them and the water is ours again.", obj: [["kill", "scorpion", 10]], mult: 1.6, pick: {q: 2}, n: 1},
  {id: "z33", npc: "kruk", lvl: 6, name: "The Rusted Caravan", text: "A caravan has been sitting in the canyon for days without moving. Go to the Rusted Caravan and find out what happened.", obj: [["explore", "rustcaravan", 1]], n: 1},
  {id: "z34", npc: "kruk", lvl: 7, req: ["z33"], name: "Swallowed Cargo", text: "The sand golems have swallowed what the raiders left of the caravan. Smash them and recover 5 crates of cargo.", obj: [["loot", "caravancargo", 5, "sandgolem", 0.5]], n: 1},
  {id: "z35", npc: "kruk", lvl: 8, req: ["z34"], name: "Raider's Brands", text: "Each raider wears a brand that shows who leads them. Bring me 4, and I will know whom to hunt.", obj: [["loot", "raiderbrand", 4, "raider", 0.45]], n: 1},
  {id: "z36", npc: "kruk", lvl: 9, req: ["z35"], name: "Sand and Stone", text: "The brands lead to the golems who guard their camp. Break 10 sand golems and the raiders have nothing to hide behind.", obj: [["kill", "sandgolem", 10]], mult: 2, pick: {q: 3}, n: 1},
  {id: "z37", npc: "morten", lvl: 2, name: "The Sealed Crypt Door", text: "A crypt door that has been sealed for centuries was found standing open. Go to the Sealed Crypt Door and take a look.", obj: [["explore", "cryptdoor", 1]], n: 1},
  {id: "z38", npc: "hilde", lvl: 3, name: "Grave Rats", text: "Grave rats are gnawing at the old coffins. Kill 10 of them.", obj: [["kill", "rat", 10]], n: 1},
  {id: "z39", npc: "hilde", lvl: 4, req: ["z38"], name: "Pinch of Gravedust", text: "The shamblers are made of old dust, and a pinch of it is needed for mourning rites. Gather 5.", obj: [["loot", "gravedust", 5, "shambler", 0.5]], n: 1},
  {id: "z40", npc: "knota", lvl: 4, req: ["z39"], to: "morten", name: "Dust for the Mourner", text: "Take this dust to Morten. He will know what to do with it.", obj: [], mult: 0.4, n: 1},
  {id: "z41", npc: "morten", lvl: 5, req: ["z40"], name: "The Plague Wolves", text: "The dust has told me what is behind the opened door: plague wolves, spreading sickness. Kill 8 of them.", obj: [["kill", "plaguewolf", 8]], mult: 1.6, pick: {q: 2}, n: 1},
  {id: "z42", npc: "ulvar", lvl: 6, name: "The Hollow Barrow", text: "A barrow in the Bonefields has been robbed. Go to the Hollow Barrow and see what remains.", obj: [["explore", "barrow", 1]], n: 1},
  {id: "z43", npc: "ulvar", lvl: 7, req: ["z42"], name: "Stolen Grave Goods", text: "Grave robbers are stripping the barrows. Take back what they stole: 6 grave goods.", obj: [["loot", "gravegoods", 6, "robber", 0.55]], n: 1},
  {id: "z44", npc: "ulvar", lvl: 8, req: ["z43"], name: "Stolen Amulets", text: "The bone guardians have taken the amulets and now wear them. Bring me 4 of them back.", obj: [["loot", "boneamulet", 4, "boneguard", 0.45]], n: 1},
  {id: "z45", npc: "ulvar", lvl: 9, req: ["z44"], name: "Tainted Glands", text: "The amulets are home, but the plague is still spreading through the bears. Bring me 5 of their glands so a cure can be made.", obj: [["loot", "plaguegland", 5, "plaguebear", 0.5]], mult: 2, pick: {q: 3}, n: 1},
  {id: "z46", npc: "brenna", lvl: 11, name: "The Broken Watchtower", text: "I want eyes on the watchtower in the north of the ridge. It went dark two nights ago. Go to the Broken Watchtower and tell me what you find.", obj: [["explore", "watchtower", 1]], n: 1},
  {id: "z47", npc: "brenna", lvl: 11, req: ["z46"], name: "Goblins in the Tower", text: "Goblins have moved into the tower since the guard left it. Kill 8 of them.", obj: [["kill", "troll", 8]], n: 1},
  {id: "z48", npc: "brenna", lvl: 12, req: ["z47"], name: "Torn Watch Orders", text: "The Ironclan left the watch orders behind when they took the tower, and their warriors have torn them up. Find 3 pages.", obj: [["loot", "ironorders", 3, "orcwar", 0.3]], n: 1},
  {id: "z49", npc: "brenna", lvl: 13, req: ["z48"], to: "halvard", name: "Orders for the Commander", text: "The pages say the Ironclan plan to take the tower back. Take them to Halvard at once.", obj: [], mult: 0.4, n: 1},
  {id: "z50", npc: "halvard", lvl: 14, req: ["z49"], name: "Hold the Tower", text: "The Ironclan will counter-attack the moment they realize what we know. Kill 12 of their warriors and the tower stays ours.", obj: [["kill", "orcwar", 12]], mult: 2.2, pick: {q: 3}, n: 1},
  {id: "z51", npc: "arvid", lvl: 12, name: "The Miner's Shrine", text: "Miners leave an offering at the shrine on the south side of the ridge before a shift. No offerings have been seen for weeks. Go to the Miner's Shrine.", obj: [["explore", "minershrine", 1]], n: 1},
  {id: "z52", npc: "arvid", lvl: 13, req: ["z51"], name: "Stolen Offerings", text: "Goblins have been stealing the offerings left at the shrine. Take 4 of them back.", obj: [["loot", "offering", 4, "troll", 0.5]], n: 1},
  {id: "z54", npc: "oswin", lvl: 16, name: "The Witch's Hut", text: "There is a hut out in the reeds where no one is supposed to live. Smoke rose from it last night. Go and have a look, but be careful.", obj: [["explore", "witchhut", 1]], n: 1},
  {id: "z55", npc: "oswin", lvl: 17, req: ["z54"], name: "Shaman Circle", text: "The goblin shamans are working for whoever is in that hut. Kill 6 of them.", obj: [["kill", "goblinshaman", 6]], n: 1},
  {id: "z56", npc: "oswin", lvl: 17, req: ["z55"], name: "Hagga's Charms", text: "The shamans carry charms from the witch. Bring me 3 so we can learn who she is.", obj: [["loot", "hagcharm", 3, "goblinshaman", 0.45]], n: 1},
  {id: "z57", npc: "oswin", lvl: 18, req: ["z56"], to: "sigvard", name: "Charms for the Captain", text: "The charms are from the Drowned Temple. Take them to Captain Sigvard.", obj: [], mult: 0.4, n: 1},
  {id: "z58", npc: "sigvard", lvl: 19, req: ["z57"], name: "Wisps of the Deep", text: "The witch and her cultists work by the light of the temple wisps, deep in the Drowned Temple. Go in and put out 8 of them.", obj: [["kill", "templebloss", 8]], mult: 2.2, pick: {q: 3}, n: 1},
  {id: "z59", npc: "mora", lvl: 16, name: "The Sunken Bell", text: "A bell sank in the marsh long ago, and sometimes it is heard at night. I want to know where it lies. Go to the Sunken Bell.", obj: [["explore", "sunkenbell", 1]], n: 1},
  {id: "z60", npc: "mora", lvl: 17, req: ["z59"], name: "Bell Fragments", text: "Something has broken the bell. Marsh ghouls carry the pieces. Bring me 5 fragments.", obj: [["loot", "bellmetal", 5, "ghoul", 0.4]], n: 1},
  {id: "z62", npc: "kira", lvl: 21, name: "The Cinder Obelisk", text: "There is an obelisk east of the watch that glows red at night. I want to know why. Go to the Cinder Obelisk.", obj: [["explore", "obelisk", 1]], n: 1},
  {id: "z63", npc: "kira", lvl: 22, req: ["z62"], name: "Obelisk Shards", text: "The gargoyles that guard the obelisk are breaking pieces off it. Bring me 6 shards, and we will learn what it is made of.", obj: [["loot", "obeliskshard", 6, "gargoyle", 0.45]], n: 1},
  {id: "z65", npc: "kira", lvl: 23, req: ["z63"], to: "runa", name: "Shards for Runa", text: "The shards are forge-stone, from a forge beneath the ashes. Take them to Runa.", obj: [], mult: 0.4, n: 1},
  {id: "z66", npc: "runa", lvl: 24, req: ["z65"], name: "Free the Forge Slaves", text: "The forge slaves of the Ember Forge are beyond saving. Enter the forge and put 10 of them to rest.", obj: [["kill", "smedjeorc", 10]], mult: 2.2, pick: {q: 3}, n: 1},
  {id: "z67", npc: "siv", lvl: 21, name: "The Scorched Bridge", text: "The bridge in the north burned down overnight, and no merchants can get through. Go to the Scorched Bridge and see how bad it is.", obj: [["explore", "scorchbridge", 1]], n: 1},
  {id: "z68", npc: "siv", lvl: 22, req: ["z67"], name: "Singed Pelts", text: "Hounds burned the bridge. Their pelts are good for fireproofing, so bring me 5 of them.", obj: [["loot", "emberpelt", 5, "hound", 0.4]], n: 1},
  {id: "z69", npc: "orm", lvl: 26, name: "The Frozen Camp", text: "A camp of pilgrims was last seen to the northeast, heading for the vault. Go to the Frozen Camp and see what is left.", obj: [["explore", "frozencamp", 1]], n: 1},
  {id: "z70", npc: "orm", lvl: 27, req: ["z69"], name: "Pilgrim's Rings", text: "The ice golems took what the pilgrims had. Bring back 5 rings so we can tell their families.", obj: [["loot", "pilgrimring", 5, "icegolem", 0.4]], n: 1},
  {id: "z71", npc: "orm", lvl: 28, req: ["z70"], to: "hedda", name: "Rings for Hedda", text: "Hedda should know who is lost. Take the rings to her.", obj: [], mult: 0.4, n: 1},
  {id: "z72", npc: "hedda", lvl: 29, req: ["z71"], name: "Silence the Spirits", text: "The pilgrims were headed for the Frost Vault, and the spirits there have been gathering the cold. Go in and silence 8 of them.", obj: [["kill", "isande", 8]], mult: 2.5, pick: {q: 4}, n: 1},
  {id: "z73", npc: "frode", lvl: 26, name: "The Giant's Footprint", text: "There is a footprint in the ice big enough to bathe in. I do not believe it is old. Go to the Giant's Footprint.", obj: [["explore", "giantprint", 1]], n: 1},
  {id: "z74", npc: "frode", lvl: 28, req: ["z73"], name: "Rime Tusks", text: "The rime trolls serve the giant. Their tusks sell well, and each one we take weakens him. Bring me 5.", obj: [["loot", "rimtusk", 5, "rimtroll", 0.4]], n: 1},
  {id: "m1", npc: "halvard", lvl: 12, name: "Kobolds of the Mine", text: "The Iron Mine is full of kobolds. Go in through the mine entrance east of the city and kill 8 mine kobolds.", obj: [["kill", "gruvkobold", 8]]},
  {id: "m2", npc: "halvard", lvl: 13, name: "The Foreman's Keys", text: "Foreman Krakk carries the keys to the whole mine. Take them from him.", obj: [["loot", "krakkkey", 1, "krakk", 1]]},
  {id: "m3", npc: "halvard", lvl: 14, name: "The Bull from the Deep", text: "Deep within the Iron Mine lives a monstrous bull. Kill it so Rimhaven can mine iron again.", obj: [["kill", "djuptjur", 1]], pick: {q: 3}, mult: 1.6},
  {id: "t1", npc: "sigvard", lvl: 17, name: "The Temple Cult", text: "Marsh cultists have seized the Drowned Temple south of the camp. Kill 8 of them.", obj: [["kill", "kultist", 8]]},
  {id: "t2", npc: "sigvard", lvl: 18, name: "The Witch's Eye", text: "Hagga the Marsh Witch sees everything through her glass eye. Take it from her.", obj: [["loot", "haggaeye", 1, "hagga", 1]]},
  {id: "t3", npc: "sigvard", lvl: 19, name: "The Sunken Prophet", text: "The prophet in the temple's depths must be stopped. Defeat him.", obj: [["kill", "profeten", 1]], pick: {q: 3}, mult: 1.6},
  {id: "g1", npc: "runa", lvl: 22, name: "Quench the Embers", text: "Living embers drift through the Ember Forge. Snuff out 8 of them.", obj: [["kill", "levandeglod", 8]]},
  {id: "g2", npc: "runa", lvl: 23, name: "The Master's Hammer", text: "Forgemaster Ignar forges the Fire Tyrant's weapons. Take his hammer.", obj: [["loot", "ignarhammer", 1, "ignar", 1]]},
  {id: "g3", npc: "runa", lvl: 24, name: "The Fire Tyrant", text: "The Fire Tyrant in the Ember Forge wants to burn all of the Ashfields. Defeat him.", obj: [["kill", "eldtyrann", 1]], pick: {q: 3}, mult: 1.6},
  {id: "v1", npc: "hedda", lvl: 27, name: "Vault Guardian", text: "Ice guardians watch over the Frost Vault north of the gate. Smash 8 of them.", obj: [["kill", "isvaktare", 8]]},
  {id: "v2", npc: "hedda", lvl: 28, name: "Skrymer's Horn", text: "Skrymer the Rime Troll blows a horn that wakes the queen. Take the horn.", obj: [["loot", "skrymerhorn", 1, "skrymer", 1]]},
  {id: "v3", npc: "hedda", lvl: 29, name: "The Ice Queen", text: "Skadi the Ice Queen must not fully awaken. Defeat her in the Frost Vault.", obj: [["kill", "skadi", 1]], pick: {q: 4}, mult: 1.6},
  {id: "c1", npc: "brenna", lvl: 11, name: "The Ironclan Raiders", text: "Ironclan warriors raid every caravan bound for Rimhaven. Kill 10 of them in Iron Ridge.", obj: [["kill", "orcwar", 10]]},
  {id: "c2", npc: "ivo", lvl: 12, req: ["c1"], name: "Plans of War", text: "The Ironclan must have a plan. Find their war plans on one of their warriors.", obj: [["loot", "warplans", 1, "orcwar", 0.3]]},
  {id: "c3", npc: "brenna", lvl: 13, name: "Spiders in the Mine", text: "Huge spiders have nested in the Iron Mine east of the city. Kill 10 mine spiders.", obj: [["kill", "gruvspindel", 10]]},
  {id: "c4", npc: "ivo", lvl: 14, name: "Hearts of the Sentinels", text: "The stone sentinels of the Iron Mine carry glowing hearts. Bring me 4 for my studies.", obj: [["loot", "golemheart", 4, "stenvakt", 0.6]]},
  {id: "c5", npc: "brenna", lvl: 18, name: "The Drowned", text: "The drowned walk the halls of the Drowned Temple in Mistmarsh. Lay 10 of them to rest.", obj: [["kill", "drunknad", 10]]},
  {id: "c6", npc: "aldric", lvl: 19, name: "The Marsh Drake", text: "A great drake terrorizes the roads of Mistmarsh. Slay it and Rimhaven will remember your name.", obj: [["kill", "dragon", 1]], mult: 1.5},
  {id: "c7", npc: "ivo", lvl: 21, name: "Heartstones", text: "The ash gargoyles carry heartstones that keep them alive. Bring me 5 from Ashfields.", obj: [["loot", "stoneheart", 5, "gargoyle", 0.5]]},
  {id: "c8", npc: "brenna", lvl: 23, name: "Hounds of the Forge", text: "Fire hounds guard the Ember Forge in Ashfields. Kill 10 of them.", obj: [["kill", "eldhund", 10]]},
  {id: "c9", npc: "brenna", lvl: 27, name: "Wolves of the Vault", text: "Frost wargs prowl the Frost Vault beyond Icegate. Kill 10.", obj: [["kill", "frostulv", 10]]},
  {id: "c10", npc: "aldric", lvl: 29, req: ["c6"], name: "Champion of Rimhaven", text: "The great ice bear of the Frost Vault is a terror of legend. Bring it down and become Rimhaven's champion.", obj: [["kill", "valvbjorn", 1]], mult: 2},
  {id: "x1", npc: "holger", lvl: 6, name: "Venom for Antidotes", text: "Spider bites are killing the woodcutters. Bring me 6 venom sacs so I can make antidotes.", obj: [["loot", "spidervenom", 6, "spider", 0.5]]},
  {id: "x2", npc: "holger", lvl: 8, name: "Stolen Goods", text: "The bandits have robbed half the valley. Take back 5 bundles of stolen goods.", obj: [["loot", "stolengoods", 5, "bandit", 0.45]]},
  {id: "x3", npc: "lyra", lvl: 6, name: "Shadow Pelts", text: "Shadow wolf pelts keep a scout hidden at night. Bring me 6.", obj: [["loot", "shadowpelt", 6, "shadewolf", 0.5]]},
  {id: "x4", npc: "lyra", lvl: 8, name: "The Lost Talismans", text: "The lost druids still wear the talismans of the grove. Bring 5 back so they can be cleansed.", obj: [["loot", "talisman", 5, "lostdruid", 0.5]]},
  {id: "x5", npc: "sune", lvl: 6, name: "Bear Grease", text: "Nothing keeps out the cold like bear grease. Get me 5 pots from the ice bears.", obj: [["loot", "beargrease", 5, "icebear", 0.5]]},
  {id: "x6", npc: "sune", lvl: 8, name: "Stolen Light", text: "The frost kobolds steal our candles. Take 8 back from them.", obj: [["loot", "kcandle", 8, "frostkobold", 0.6]]},
  {id: "x7", npc: "kruk", lvl: 7, name: "Golem Grit", text: "The grit inside the sand golems makes the best whetstones. Bring me 6 handfuls.", obj: [["loot", "golemgrit", 6, "sandgolem", 0.5]]},
  {id: "x8", npc: "kruk", lvl: 9, name: "The Raider's Map", text: "One of the raiders carries a map of all their hideouts. Find it.", obj: [["loot", "raidermap", 1, "raider", 0.2]], mult: 1.2},
  {id: "x9", npc: "ulvar", lvl: 7, name: "Plague Samples", text: "I must understand the plague. Bring me 5 samples from the plague bears.", obj: [["loot", "plaguesample", 5, "plaguebear", 0.5]]},
  {id: "x10", npc: "ulvar", lvl: 8, name: "Family Rings", text: "The grave robbers have stolen rings from our dead. Take back 4.", obj: [["loot", "familyring", 4, "robber", 0.4]]},
  {id: "x11", npc: "sigvard", lvl: 16, name: "The Goblin Warband", text: "A goblin warband gathers in the marsh. Kill 12 marsh goblins.", obj: [["kill", "goblin", 12]]},
  {id: "x12", npc: "mora", lvl: 17, name: "Goblin Totems", text: "The goblin shamans carve totems from bog oak. Bring me 5 and I will pay well.", obj: [["loot", "goblintotem", 5, "goblinshaman", 0.5]]},
  {id: "x13", npc: "siv", lvl: 21, name: "Ash Hound Fangs", text: "Ash hound fangs never stop glowing. Bring me 6.", obj: [["loot", "houndfang", 6, "hound", 0.5]]},
  {id: "x14", npc: "runa", lvl: 22, name: "Gargoyles of Ashfields", text: "Ash gargoyles swoop down on our patrols. Smash 10 of them.", obj: [["kill", "gargoyle", 10]]},
  {id: "x15", npc: "frode", lvl: 26, name: "Frost Wolf Pelts", text: "Travellers freeze on the road to Icegate. Bring me 6 frost wolf pelts for cloaks.", obj: [["loot", "frostpelt", 6, "frostwolf", 0.5]]},
  {id: "x16", npc: "hedda", lvl: 28, name: "Cores of Living Ice", text: "The ice golems have hearts of pure cold. Bring me 5 cores.", obj: [["loot", "icecore", 5, "icegolem", 0.5]]},
  // ---- the Southern Reaches (levels 30–40)
  {id: "sr0", npc: "halvard", lvl: 30, to: "harbormaster", name: "Across the Sea", text: "Our scouts have sighted unknown land across the southern sea. Ships sail from Stormhaven, on the south coast. Report to Harbormaster Ylva.", obj: [], mult: 0.5},
  {id: "sr1", npc: "harbormaster", lvl: 30, to: "aldwin", name: "The Southern Reaches", text: "Captain Maren sails for Port Solace from the end of the pier. Governor Aldwin is expecting reinforcements. Go to him.", obj: [], mult: 0.5},
  {id: "so1", npc: "aldwin", lvl: 30, name: "Crabs on the Docks", text: "Tidecrawlers swarm the beaches and attack anyone unloading cargo. Kill 10 of them.", obj: [["kill", "tidecrab", 10]]},
  {id: "so2", npc: "sefa", lvl: 30, name: "Shell Grit", text: "Ground tidecrawler shell makes a fine healing salve. Bring me 8 handfuls of shell grit.", obj: [["loot", "crabgrit", 8, "tidecrab", 0.6]], items: {potHp3: 2}},
  {id: "so3", npc: "mira", lvl: 30, name: "Charting the Coast", text: "Every map needs a landmark. Find the Old Lighthouse on the western shore.", obj: [["explore", "oldlighthouse", 1]]},
  {id: "so4", npc: "mira", lvl: 31, req: ["so3"], name: "Salvage of the Gull", text: "The Gull ran aground east of here. Recover 6 crates of its cargo from the shore before the corsairs do.", obj: [["collect", "saltcrate", 6]]},
  {id: "so5", npc: "aldwin", lvl: 31, req: ["so1"], name: "The Corsair Threat", text: "Corsairs raid our supply lines along the coast. Kill 8 Saltwind Corsairs.", obj: [["kill", "corsair", 8]]},
  {id: "so6", npc: "mira", lvl: 31, req: ["so4"], name: "Stolen Charts", text: "The corsairs stole my charts of the southern coast. Take back 6 of them.", obj: [["loot", "seacharts", 6, "corsair", 0.5]]},
  {id: "so7", npc: "aldwin", lvl: 31, name: "Stalkers in the Grass", text: "Coast stalkers hunt in the tall grass outside the walls. Kill 10.", obj: [["kill", "coaststalker", 10]]},
  {id: "so8", npc: "aldwin", lvl: 33, req: ["so5"], name: "Blackwake's End", text: "Captain Blackwake leads the corsairs from his camp on the western coast. End his raids.", obj: [["kill", "blackwake", 1]], mult: 1.5},
  {id: "so9", npc: "aldwin", lvl: 32, req: ["so5"], to: "tahl", name: "Into the Tangle", text: "Ranger Tahl holds Vinewatch, deep in the jungle to the east. He has asked for help. Go to him.", obj: [], mult: 0.5},
  {id: "vi1", npc: "tahl", lvl: 32, name: "Panther Pelts", text: "Vine panthers stalk our scouts. Bring me 8 sleek pelts; the hides make fine silent boots.", obj: [["loot", "sleekpelt", 8, "vinepanther", 0.6]]},
  {id: "vi2", npc: "nessa", lvl: 33, name: "Venom for Antidotes", text: "Venomweb bites kill within the hour. I need 8 venom glands to brew antidotes.", obj: [["loot", "venomgland", 8, "venomweb", 0.6]], items: {potHp3: 2}},
  {id: "vi3", npc: "tahl", lvl: 33, name: "Troll Trouble", text: "Jungle trolls have taken the old paths. Kill 10.", obj: [["kill", "jungletroll", 10]]},
  {id: "vi4", npc: "tahl", lvl: 34, req: ["vi3"], name: "The Overgrown Idol", text: "The trolls worship an idol deep in the Tangle. Find it.", obj: [["explore", "sunkenidol", 1]]},
  {id: "vi5", npc: "tahl", lvl: 35, req: ["vi4"], name: "Ix'tala the Vinequeen", text: "Ix'tala commands the jungle from her grove to the east. Slay her and the Tangle will be ours.", obj: [["kill", "vinequeen", 1]], mult: 1.5},
  {id: "vi6", npc: "tahl", lvl: 34, req: ["vi3"], to: "khamar", name: "The Burning Sands", text: "Khamar keeps the Sunwell Oasis in the dunes to the south-east. He needs help. Go to him.", obj: [], mult: 0.5},
  {id: "du1", npc: "khamar", lvl: 34, name: "Scorpid Season", text: "Dune scorpids poison our water. Kill 10.", obj: [["kill", "dunescorpid", 10]]},
  {id: "du2", npc: "zaira", lvl: 35, name: "Wraiths in the Wind", text: "Sand wraiths howl through the dunes at all hours. Bring me 6 wraith essences.", obj: [["loot", "wraithessence", 6, "sandwraith", 0.6]]},
  {id: "du3", npc: "khamar", lvl: 35, name: "Glass Hearts", text: "Glass golems walk where lightning struck the sand. Shatter 8 of them.", obj: [["kill", "glassgolem", 8]]},
  {id: "du4", npc: "khamar", lvl: 36, req: ["du1"], name: "The Sunken Spire", text: "A spire rises from the sand to the north. Scout it for me.", obj: [["explore", "sunspire", 1]]},
  {id: "du5", npc: "khamar", lvl: 37, req: ["du4"], name: "Sandmaw the Devourer", text: "Sandmaw swallows whole caravans in the far east of the dunes. Slay it.", obj: [["kill", "sandmaw", 1]], mult: 1.5},
  {id: "du6", npc: "khamar", lvl: 36, req: ["du3"], to: "hallgrim", name: "Word from Thornhold", text: "Thane Hallgrim of Thornhold, in the west, is under siege. Go to him.", obj: [], mult: 0.5},
  {id: "th1", npc: "hallgrim", lvl: 36, name: "Razorback Roundup", text: "Razorbacks trample our fields. Kill 10.", obj: [["kill", "razorback", 10]]},
  {id: "th2", npc: "hallgrim", lvl: 37, name: "Brutes at the Gate", text: "Thornreach brutes test our walls every night. Kill 10.", obj: [["kill", "thornbrute", 10]]},
  {id: "th3", npc: "hedvig", lvl: 37, name: "Wyvern Plate", text: "Wyvern scales make the best armour plates. Bring me 6.", obj: [["loot", "wyvernplate", 6, "canyonwyvern", 0.6]]},
  {id: "th4", npc: "hallgrim", lvl: 37, name: "The Bleached Bones", text: "Something huge died north of here. Find the bones and tell me what you see.", obj: [["explore", "bonepit", 1]]},
  {id: "th5", npc: "hallgrim", lvl: 39, req: ["th2"], name: "Gorrak Thornhide", text: "Gorrak leads the brutes from his den to the west. Bring him down.", obj: [["kill", "gorrak", 1]], mult: 1.5},
  {id: "th6", npc: "hallgrim", lvl: 38, req: ["th2"], to: "sera", name: "The Last Light", text: "Lastlight stands alone against the Dreadspire. Lightwarden Sera needs every blade. Go to her.", obj: [], mult: 0.5},
  {id: "dr1", npc: "sera", lvl: 38, name: "Knights of Dread", text: "Dread knights march from the peaks. Kill 10.", obj: [["kill", "dreadknight", 10]]},
  {id: "dr2", npc: "aldo", lvl: 38, name: "Silence the Cult", text: "The Dreadspire cultists call the void into our world. Kill 10.", obj: [["kill", "dreadcaster", 10]]},
  {id: "dr3", npc: "aldo", lvl: 39, name: "Void Cores", text: "The void fiends are held together by dark cores. Bring me 6 so I can study them.", obj: [["loot", "voidcore", 6, "voidfiend", 0.6]]},
  {id: "dr4", npc: "aldo", lvl: 39, req: ["dr2"], name: "The Dread Tomes", text: "The cultists carry tomes of their rites. Bring me 5.", obj: [["loot", "dreadtome", 5, "dreadcaster", 0.5]]},
  {id: "dr5", npc: "sera", lvl: 39, req: ["dr1"], name: "The Void Rift", text: "A rift has opened west of the peaks. Find it.", obj: [["explore", "voidrift", 1]]},
  {id: "dr6", npc: "sera", lvl: 40, req: ["dr5", "dr3"], name: "Malakar the Dread Lord", text: "Malakar rules the Dreadspire from his throne in the far south. End his reign. Bring friends.", obj: [["kill", "malakar", 1]], mult: 2}
];
// gathering quests: raise your Mining and Herbalism (from the smiths and alchemists of the race towns, then Rimhaven's smith and apothecary)
for(const [smith, alch] of [["bror", "linnea"], ["elvar", "faelin"], ["torvald", "ingrid"], ["grosh", "urk"], ["knota", "hilde"]]){
  QUESTS.push({id: "pm_" + smith, npc: smith, lvl: 2, n: true, mult: 0.6, name: "The Miner's Pick", text: "Every adventurer should know how to mine. Raise your Mining skill to 15.", obj: [["skill", "mining", 15]]},
    {id: "ph_" + alch, npc: alch, lvl: 2, n: true, mult: 0.6, name: "The Herbalist's Eye", text: "Every adventurer should know the herbs of the land. Raise your Herbalism skill to 15.", obj: [["skill", "herb", 15]], items: {potHp: 1}}); }
QUESTS.push(
  {id: "pm40", npc: "oreman", lvl: 11, n: true, mult: 0.7, name: "Deeper Veins", text: "Gold ore in Iron Ridge requires a skilled miner. Raise your Mining skill to 40.", obj: [["skill", "mining", 40]]},
  {id: "pm80", npc: "oreman", lvl: 18, req: ["pm40"], n: true, mult: 0.7, name: "Black Glass and Fire", text: "Obsidian in the Ashfields requires an experienced miner. Raise your Mining skill to 80.", obj: [["skill", "mining", 80]]},
  {id: "pm110", npc: "oreman", lvl: 24, req: ["pm80"], n: true, mult: 0.8, name: "Master of the Pick", text: "Rime crystal in Frostcrown can only be mined by a master. Raise your Mining skill to 110.", obj: [["skill", "mining", 110]]},
  {id: "night1", npc: "apoth", lvl: 10, n: true, mult: 0.8, nightOnly: true, name: "Moonbloom", text: "Moonbloom only blooms at night. Gather 5 in Iron Ridge, Moonwood, the Bonefields or Mistmarsh. Requires Herbalism 20.", obj: [["collect", "moonbloom", 5]], items: {potMana2: 1, potHp2: 1}},
  {id: "ph40", npc: "apoth", lvl: 11, n: true, mult: 0.7, name: "Rarer Herbs", text: "The rare herbs of the marsh require a skilled herbalist. Raise your Herbalism skill to 40.", obj: [["skill", "herb", 40]], items: {potHp2: 1}},
  {id: "ph80", npc: "apoth", lvl: 18, req: ["ph40"], n: true, mult: 0.7, name: "Flowers of the Ashfields", text: "Fire blooms in the Ashfields require an experienced herbalist. Raise your Herbalism skill to 80.", obj: [["skill", "herb", 80]], items: {potHp2: 2}},
  {id: "ph110", npc: "apoth", lvl: 24, req: ["ph80"], n: true, mult: 0.8, name: "Master Herbalist", text: "Ice blooms in Frostcrown can only be gathered by a master. Raise your Herbalism skill to 110.", obj: [["skill", "herb", 110]], items: {potHp3: 1}});

// ---------------------------------------------------------------- riding: learn it at level 20 from the stablemaster in Rimhaven, then buy a mount (60% faster)
export const RIDING_LVL = 20, RIDING_COST = 120, MOUNT_SPEED = 1.6;
export const MOUNTS = {
  horse: {name: "Brown Horse", price: 80, color: "#7a4e2e", mane: "#2a1a10"},
  gray: {name: "Gray Stallion", price: 80, color: "#9aa0a6", mane: "#e8eef2"},
  ram: {name: "Great Stag", price: 90, color: "#c8b898", mane: "#6a5a4a", horns: true},
  wolf: {name: "Dire Wolf", price: 90, color: "#4a4a52", mane: "#2a2a30", wolf: true}
};
// ---------------------------------------------------------------- shops
export const GOODS = [["potHp", 12], ["potHp2", 35], ["potHp3", 90], ["potMana", 12], ["potMana2", 90], ["elixir", 350], ["elixirIron", 400], ["elixirKeen", 400], ["elixirSage", 400]];
// bags sold by merchants (bigger bags drop from monsters)
export const BAG_GOODS = [["bag6", 15], ["bag8", 60], ["bag10", 180]];
export const GOODS_BASIC = GOODS.filter(([k]) => k.startsWith("pot"));
export const trainCost = lvl => lvl <= 1 ? 0 : Math.round(lvl * lvl * 1.2 + 4);
export const respecCost = level => Math.round(10 + level * level * 0.4);   // 50 gold at level 10, 170 at 20, 370 at 30
