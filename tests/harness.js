'use strict';
/*
 * Тесты Preset Switch: настоящий dispatch и tera-data из TERA Toolbox, поддельный сервер и окна Electron.
 *
 *   git clone --depth 1 https://github.com/tera-private-toolbox/tera-toolbox ../tera-toolbox
 *   node tests/harness.js          (или TOOLBOX_DIR=/путь/к/tera-toolbox node tests/harness.js)
 *
 * Каждая проверка печатает «ok: …» или «FAIL: …»; при ошибках код выхода 1.
 */
global.TeraProxy = { DevMode: false };
const path = require('path');
const TB = path.resolve(process.env.TOOLBOX_DIR || path.join(__dirname, '..', '..', 'tera-toolbox'));
const MOD = path.resolve(__dirname, '..');
// Модули Toolbox (tera-data-parser и др.) — как при запуске внутри Toolbox
process.env.NODE_PATH = [path.join(TB, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('module').Module._initPaths();
const Dispatch = require(path.join(TB, 'node_modules/tera-network-proxy/lib/connection/dispatch.js'));
const data = require(path.join(TB, 'data/data.json'));
const migrate = require(path.join(MOD, 'settings_migrator.js'));
const PresetSwitch = require(path.join(MOD, 'index.js'));
const EventEmitter = require('events');
const Module = require('module');
const origLoad = Module._load;
class FakeWinOld extends EventEmitter { constructor(){ super(); this.size=[0,0]; this.onTop=false; this.opacity=1; } setOpacity(o){ this.opacity=o; } setResizable(){} setContentSize(w,h){ this.content=[w,h]; } center(){} restore(){} setAlwaysOnTop(v){ this.onTop=v; } setSize(w,h){ this.size=[w,h]; } setMinimumSize(){} getPosition(){ return [10,20]; } getSize(){ return this.size; } isDestroyed(){ return false; } isMinimized(){ return false; } show(){} focus(){} minimize(){} }
class FakeHost extends EventEmitter { constructor(mod, file, opts){ super(); this.file=file; this.opts=opts; this.sent=[]; this.window=null; global.__host=this; } show(){ if(!this.window) this.window=new FakeWin(); } send(...a){ this.sent.push(a); } close(){ this.closed=true; } }
global.__shortcuts = new Map();
global.__windows = [];
class FakeBW extends EventEmitter {
    constructor(opts) { super(); this.opts = opts; this.size = [opts.width, opts.height]; this.onTop = !!opts.alwaysOnTop; this.opacity = 1; this.destroyed = false; this.content = null;
        this.webContents = Object.assign(new EventEmitter(), { sent: [], send: (ch, ...a) => { if (ch === 'preset-switch') this.webContents.sent.push(a); if (a[0] === 'ping' && !this.noPong) setImmediate(() => global.__ipcMain.emit('preset-switch', { sender: this.webContents }, 'pong', a[1], true, 'visible')); }, invalidate: () => { this.invalidated = (this.invalidated || 0) + 1; }, input: [], sendInputEvent: ev => { this.webContents.input.push(ev.type); } }); global.__windows.push(this); }
    loadFile(f) { this.file = require('path').basename(f); }
    setOpacity(o) { this.opacity = o; } setContentSize(w, h) { this.content = [w, h]; } center() {} restore() {} setAlwaysOnTop(v) { this.onTop = v; }
    setSize(w, h) { this.size = [w, h]; } setPosition(x, y) { this.pos = [x, y]; } getPosition() { return this.pos || [10, 20]; } getSize() { return this.size; } isDestroyed() { return this.destroyed; } isMinimized() { return false; } isVisible() { return this.visible !== false && !this.hidden; }
    show() { this.shown = true; this.visible = true; } showInactive() { this.shown = 'inactive'; this.visible = true; } hide() { this.visible = false; } isFocused() { return !!this.focused; } focus() {} minimize() { this.minimized = true; }
    close() { this.destroyed = true; this.emit('closed'); }
}
const ipcMain = new EventEmitter();
global.__ipcMain = ipcMain;
global.__cursor = { x: 500, y: 300 };
const fakeElectron = { BrowserWindow: FakeBW, ipcMain, screen: { getCursorScreenPoint: () => global.__cursor, getAllDisplays: () => [{ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }] },
  globalShortcut: { register(a, cb){ if (a === 'F12') return false; global.__shortcuts.set(a, cb); return true; }, unregister(a){ global.__shortcuts.delete(a); } } };
Module._load = function(req, ...rest){ if (req==='electron') return fakeElectron; return origLoad.call(this, req, ...rest); };

const PV = 376012;
const sentToServer = [];
const chat = [];
const sentToClient = [];

const connection = {
    metadata: { maps: { protocol: data.maps[PV], sysmsg: {} }, protocolVersion: PV, majorPatchVersion: 100, minorPatchVersion: 2, platform: 'pc', dataFolder: path.join(TB, 'data') },
    sendServer(buf) { sentToServer.push(Buffer.from(buf)); fakeServer(Buffer.from(buf)); },
    sendClient(buf) { sentToClient.push(Buffer.from(buf)); }
};
const dispatch = new Dispatch(connection);
const name = c => dispatch.protocolMap.code.get(c);

// ---- fake game server state
const server = {
    crests: new Map([[1, true], [2, true], [3, false], [4, false]]),
    ep: 0,
    polish: new Map([[1102, 17110203], [1104, 17112002]]),
    options: [[1102, 17110201], [1102, 17110202], [1102, 17110203], [1104, 17112001], [1104, 17112002], [1104, 17112003]]
};
function toClient(n, v, ev) { setImmediate(() => { const out = dispatch.handle(dispatch.toRaw(n, v, ev), true, false); if (out) connection.sendClient(out); }); }
function sendCrestInfo() { toClient('S_CREST_INFO', 2, { points: 65, pointsActive: 0, crests: [...server.crests].map(([id, enable]) => ({ id, enable })) }); }
function sendEpPage() { toClient('TTB_S_LOAD_EP_PAGE', 1, { usedPoints: 500, activePreset: server.ep, numUnlockedAdditionalPresets: 4, perks: [] }); }
function sendPolishList() { toClient('S_RP_SKILL_POLISHING_LIST', 1, { optionEffects: server.options.map(([group, id]) => ({ group, id, active: server.polish.get(group) === id })), levelEffects: [] }); }
function rawToClient(n, body, padded) {
    const off = 4 + (padded ? 8 : 0);
    const b = Buffer.alloc(off + body.length); b.writeUInt16LE(b.length, 0); b.writeUInt16LE(dispatch.protocolMap.name.get(n), 2); body.copy(b, off);
    setImmediate(() => dispatch.handle(b, true, false));
}

function fakeServer(buf) {
    const n = name(buf.readUInt16LE(2));
    const padded = dispatch.protocolMap.padding[buf.readUInt16LE(2)];
    const body = buf.slice(4 + (padded ? 8 : 0));
    if (buf.readUInt16LE(0) !== buf.length) throw new Error(`bad length header in ${n}`);
    switch (n) {
        case 'C_CREST_APPLY_LIST': {
            if (server.rejectList || contract.active) { toClient('S_CREST_CHANGE_FAIL', 1, {}); break; }
            const ev = dispatch.fromRaw(n, 2, buf);
            for (const id of server.crests.keys()) server.crests.set(id, ev.glyphs.includes(id));
            sendCrestInfo(); break;
        }
        case 'C_CREST_APPLY': {
            const ev = dispatch.fromRaw(n, 2, buf);
            server.crests.set(ev.id, ev.enable); toClient('S_CREST_APPLY', 2, ev); break;
        }
        case 'C_LOAD_EP_PAGE': server.ep = body.readUInt32LE(0) - 1; sendEpPage(); break; // client sends 1-based page
        case 'C_RQ_SKILL_POLISHING_CHANGE_OPTION': {
            const group = body.readUInt32LE(0), id = body.readUInt32LE(4);
            server.polish.set(group, id);
            const r = Buffer.alloc(9); r.writeUInt8(1, 0); r.writeUInt32LE(group, 1); r.writeUInt32LE(id, 5);
            rawToClient('S_RP_SKILL_POLISHING_CHANGE_OPTION', r, false); break;
        }
        case 'C_RQ_SKILL_POLISHING_LIST': sendPolishList(); break;
        case 'C_CHANGE_CARD_PRESET': {
            server.cardRequests = (server.cardRequests || 0) + 1;
            server.card = body.readUInt32LE(0);
            const r = Buffer.alloc(4); r.writeUInt32LE(server.card, 0);
            rawToClient('S_CHANGE_CARD_PRESET', r, false);
            break;
        }
        case 'C_REQUEST_SPAWN_SERVANT': {
            server.spawnRequests = (server.spawnRequests || 0) + 1;
            const sid = body.readInt32LE(8), dbid = body.readUInt32LE(12), sv = SERVANTS[dbid];
            if (!sv || sv.id !== sid) break;
            const prev = server.out[sv.type];
            if (prev) toClient('S_REQUEST_DESPAWN_SERVANT', 1, { gameId: prev.gameId, despawnType: 0 });
            const gameId = ++servantGameId;
            server.out[sv.type] = { dbid, gameId };
            toClient('S_REQUEST_SPAWN_SERVANT', 4, { gameId, dbid: BigInt(dbid), loc: { x: 0, y: 0, z: 0 }, w: 0, type: sv.type, id: sv.id, ownerId: game.me.gameId, giftedSkills: [], abilities: [], name: sv.name });
            break;
        }
        case 'C_CHANGE_EQUIP_PRESET': {
            const ev = dispatch.fromRaw(n, 1, buf); // официальная функция чтения из tera-data
            server.lastEquip = ev;
            if (ev.gameId !== game.me.gameId) break;
            if (ev.items.some(i => !OWNED.includes(Number(i.dbid)))) break;
            server.equip = {};
            for (const i of ev.items) server.equip[i.slot] = Number(i.dbid);
            setImmediate(syncInv);
            break;
        }
    }
}

// Real client action: handle() then forward (like the proxy does)
function clientSends(n, body) {
    const code = dispatch.protocolMap.name.get(n);
    const off = 4 + (dispatch.protocolMap.padding[code] ? 8 : 0);
    const b = Buffer.alloc(off + body.length); b.writeUInt16LE(b.length, 0); b.writeUInt16LE(code, 2); body.copy(b, off);
    const out = dispatch.handle(b, false, false);
    if (out) connection.sendServer(out);
}
const u32 = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeUInt32LE(x, 4 * i)); return b; };

// ---- mock mod
const timeouts = new Set();
const game = new EventEmitter(); game.me = Object.assign(new EventEmitter(), { name: 'Крушитель', inCombat: false, alive: true });
// Как в Toolbox (bin/mod.js): при leave_game снимаются все таймеры мода
game.on('leave_game', () => { for (const t of timeouts) { clearTimeout(t); clearInterval(t); } timeouts.clear(); });
const contract = new EventEmitter(); contract.active = false; contract.type = null;
game.me.gameId = 9007199254740993n;
game.me.is = id => id === game.me.gameId;
// помощники на «сервере»: dbid -> { id, type, name }
const SERVANTS = { 724968: { id: 1020, type: 0, name: 'Котик' }, 725136: { id: 1016, type: 1, name: 'Карас' }, 725200: { id: 1033, type: 0, name: 'Совушка' } };
server.out = {}; // type -> dbid
let servantGameId = 5000n;
const inventory = new EventEmitter(); inventory.equipment = { slots: {} }; inventory.dbids = {};
const OWNED = [1001, 1003, 1008, 1009, 1017, 2001, 2003, 2008];
server.equip = { 1: 1001, 3: 1003, 8: 1008, 9: 1009, 17: 1017 };
server.crystals = { 1001: [111, 222] };
function syncInv() {
    inventory.dbids = {}; inventory.equipment = { slots: {} };
    for (const d of OWNED) inventory.dbids[String(d)] = { id: d + 50000, dbid: BigInt(d), passivitySet: 1, crystals: server.crystals[d] || [], data: { name: `Предмет ${d}` } };
    for (const [slot, d] of Object.entries(server.equip)) inventory.equipment.slots[slot] = inventory.dbids[String(d)];
    inventory.emit('update');
}
function wear(map) { Object.assign(server.equip, map); syncInv(); }
game.initialize = n => { if (n === 'contract') game.contract = contract; if (n === 'inventory') game.inventory = inventory; };
const commands = new Map();
let settings = migrate(null, 3);
const mod = {
    get settings() { return settings; }, set settings(v) { settings = v; },
    saveSettings() {}, majorPatchVersion: 100, dispatch, game,
    log: (...a) => console.log('[log]', ...a), warn: (...a) => console.log('[warn]', ...a), error: (...a) => console.log('[error]', ...a),
    hook: (...a) => dispatch.hook('preset-switch', ...a),
    tryHook(...a) { try { return dispatch.hook('preset-switch', ...a); } catch (e) { console.log('[tryHook fail]', a[0], e.message); return null; } },
    unhook: h => dispatch.unhook(h),
    toServer: (...a) => dispatch.write(true, ...a),
    send: (n, v, d) => dispatch.write(n[0] === 'C', n, v, d),
    setTimeout(cb, ms) { const t = setTimeout(() => { timeouts.delete(t); cb(); }, ms / 20); timeouts.add(t); return t; },
    clearTimeout(t) { clearTimeout(t); timeouts.delete(t); },
    setInterval(cb, ms) { const t = setInterval(cb, ms / 20); timeouts.add(t); return t; },
    clearInterval(t) { clearInterval(t); timeouts.delete(t); },
    clientInterface: { hasFocus: async () => global.__focus },
    command: { message: m => { chat.push(m); console.log('  [chat]', m); }, add(c, cb) { [].concat(c).forEach(x => { x = x.toLowerCase(); if (commands.has(x)) throw new Error('Command already registered: ' + x); commands.set(x, cb); }); }, remove(c) { [].concat(c).forEach(x => commands.delete(x.toLowerCase())); } }
};
commands.set('pet', () => 'other-mod'); // команда другого мода
const instance = new PresetSwitch(mod);
const run = (...args) => commands.get(args[0])(...args.slice(1));
const tick = ms => new Promise(r => setTimeout(r, ms));
const assert = (c, m) => { if (!c) { console.log('FAIL:', m); process.exitCode = 1; } else console.log('ok:', m); };

(async () => {
    // Login data
    syncInv();
    sendCrestInfo(); toClient('S_LOAD_EP_INFO', 2, { level: 1, activePreset: 0, numUnlockedAdditionalPresets: 4, perks: [] }); sendPolishList();
    await tick(20);

    // === TANK set up manually: page 1 (client sends 1-based "2"? use page index 0 -> sends 1), glyphs 1,2, polish 1102=17110203, 1104=17112002
    // User clicks talent page 1 (already 0) -> click to page 2 then back to page 1 to teach both
    clientSends('C_LOAD_EP_PAGE', u32(2)); await tick(20);
    clientSends('C_LOAD_EP_PAGE', u32(1)); await tick(20);
    // User toggles polishing to tank option (re-click current)
    clientSends('C_RQ_SKILL_POLISHING_CHANGE_OPTION', u32(1104, 17112002)); await tick(20);
    run('preset', 'save', 'tank'); await tick(20);

    // === DD set up manually
    clientSends('C_RQ_SKILL_POLISHING_CHANGE_OPTION', u32(1104, 17112003)); await tick(20);
    clientSends('C_RQ_SKILL_POLISHING_CHANGE_OPTION', u32(1102, 17110201)); await tick(20);
    clientSends('C_LOAD_EP_PAGE', u32(2)); await tick(20);
    clientSends('C_CREST_APPLY', Buffer.from([3, 0, 0, 0, 1])); await tick(20);
    clientSends('C_CREST_APPLY', Buffer.from([1, 0, 0, 0, 0])); await tick(20);
    wear({ 1: 2001, 3: 2003, 8: 2008 });
    run('preset', 'save', 'dd'); await tick(20);
    clientSends('C_RQ_SKILL_POLISHING_LIST', Buffer.alloc(0)); await tick(20);

    console.log('settings.learned =', JSON.stringify(settings.learned));
    const tank = settings.characters['Крушитель'].builds.tank, dd = settings.characters['Крушитель'].builds.dd;
    assert(JSON.stringify(tank.crests) === '[1,2]' && tank.epPreset === 0 && tank.polish['1102'] === 17110203 && tank.polish['1104'] === 17112002, 'tank build saved');
    assert(tank.equip && tank.equip[1].dbid === '1001' && !tank.equip[17] && dd.equip[1].dbid === '2001' && tank.parts.equip === true, 'equipment snapshot (no costumes)');
    assert(JSON.stringify(dd.crests) === '[2,3]' && dd.epPreset === 1 && dd.polish['1102'] === 17110201 && dd.polish['1104'] === 17112003, 'dd build saved');

    // === Switch to tank (option 17110203 was never clicked -> must be synthesized from template)
    sentToServer.length = 0;
    run('preset', 'tank'); await tick(400);
    assert(server.ep === 0, 'server talent page = tank');
    assert(server.crests.get(1) && server.crests.get(2) && !server.crests.get(3) && !server.crests.get(4), 'server glyphs = tank');
    assert(server.polish.get(1102) === 17110203 && server.polish.get(1104) === 17112002, 'server polishing = tank (incl. synthesized packet)');
    assert(server.equip[1] === 1001 && server.equip[3] === 1003 && server.equip[8] === 1008 && server.equip[9] === 1009 && server.equip[17] === 1017, 'server equipment = tank, costume kept');
    const le = server.lastEquip;
    assert(le && le.items.length === 5 && le.crystals.length === 2 && le.crystals.every(c => c.slot === 1) && le.crystals.map(c => c.id).join() === '111,222', 'official reader parses our C_CHANGE_EQUIP_PRESET (items+interleaved crystals)');
    console.log('  sent:', sentToServer.map(b => `${name(b.readUInt16LE(2))}:${b.toString('hex')}`).join('\n        '));

    // === Switch to dd and again to dd (no-op)
    run('preset', 'dd'); await tick(400);
    assert(server.ep === 1 && server.crests.get(3) && !server.crests.get(1) && server.polish.get(1102) === 17110201 && server.polish.get(1104) === 17112003, 'server = dd');
    sentToServer.length = 0;
    run('preset', 'dd'); await tick(200);
    assert(sentToServer.filter(b => name(b.readUInt16LE(2)) !== 'C_RQ_SKILL_POLISHING_LIST').length === 0, 'no packets when already in dd');

    // === combat block
    game.me.inCombat = true; sentToServer.length = 0; run('preset', 'tank'); await tick(100);
    assert(sentToServer.length === 0, 'blocked in combat'); game.me.inCombat = false;

    run('preset', 'status'); run('preset', 'show', 'tank'); await tick(100);
    run('preset', 'debug'); clientSends('C_LOAD_EP_PAGE', u32(1)); await tick(30); run('preset', 'debug');

    // === GUI: панель кнопок + окно управления (BrowserWindow + ipcMain)
    settings.gui.managerOnLogin = true;
    game.emit('enter_game'); await tick(150);
    const winOf = file => global.__windows.filter(w => w.file === file && !w.destroyed).pop();
    const BAR = () => winOf('bar.html'), MGR = () => winOf('index.html');
    assert(BAR() && MGR() && BAR().opts.focusable === false && BAR().opts.skipTaskbar === true && BAR().opts.resizable === false && MGR().opts.resizable === true, 'bar + manager opened on login');
    const H = { emit: (n, ...a) => ipcMain.emit('preset-switch', { sender: MGR().webContents }, n, ...a) };
    const fromBar = (n, ...a) => ipcMain.emit('preset-switch', { sender: BAR().webContents }, n, ...a);
    H.emit('ready'); await tick(30);
    const last = () => MGR().webContents.sent.filter(x => x[0] === 'state').pop()[1];
    const lastBar = () => BAR().webContents.sent.filter(x => x[0] === 'state').pop()[1];
    // сообщение от чужого окна игнорируется
    ipcMain.emit('preset-switch', { sender: {} }, 'setting', 'delay', 999); await tick(20);
    assert(settings.delay !== 999, 'ipc from foreign window ignored');
    let s = last();
    assert(s.character === 'Крушитель' && s.builds.length === 2 && s.options.theme === 'tera' && s.version === require(path.join(MOD, 'module.json')).version && s.barOpen === true, 'state pushed with options+version');
    assert(lastBar() && lastBar().builds.length === 2, 'bar gets state too');

    // hotkeys
    H.emit('update', 'tank', { hotkey: 'Ctrl+Alt+1' }); await tick(30);
    H.emit('update', 'dd', { hotkey: 'Ctrl+Alt+1' }); await tick(30);
    assert(/уже назначена/.test(last().report.text), 'duplicate hotkey rejected');
    H.emit('update', 'dd', { hotkey: 'F12' }); await tick(30);
    assert(/занял другой процесс/.test(last().report.text), 'taken hotkey rejected');
    H.emit('update', 'dd', { hotkey: 'Ctrl+Alt+2', icon: 'fist', color: '#ff6b6b' }); await tick(30);
    assert(global.__shortcuts.has('Ctrl+Alt+1') && global.__shortcuts.has('Ctrl+Alt+2'), 'hotkeys registered');
    s = last(); const ddb = s.builds.find(b => b.name === 'dd');
    assert(ddb.icon === 'fist' && ddb.color === '#ff6b6b' && ddb.hotkey === 'Ctrl+Alt+2', 'build icon/color/hotkey updated');
    H.emit('update', 'dd', { icon: '<script>', color: 'red' }); await tick(30);
    assert(last().builds.find(b => b.name === 'dd').icon === 'fist', 'invalid icon ignored');

    // hotkey applies build (window closed -> chat)
    run('preset', 'tank'); await tick(400);
    chat.length = 0;
    global.__shortcuts.get('Ctrl+Alt+2')(); await tick(400);
    assert(server.ep === 1 && server.polish.get(1102) === 17110201, 'hotkey switched to dd');

    // open window (contract) -> glyphs placed one by one, warning
    contract.active = true; contract.type = 78; contract.emit('begin');
    sentToServer.length = 0;
    H.emit('apply', 'tank'); await tick(500);
    s = last();
    assert(!sentToServer.some(b => name(b.readUInt16LE(2)) === 'C_CREST_APPLY_LIST') && sentToServer.some(b => name(b.readUInt16LE(2)) === 'C_CREST_APPLY'), 'with open window: no list, single toggles');
    assert(s.report.level === 'warn' && /по одному/.test(s.report.text) && server.crests.get(1) && !server.crests.get(3), 'warn report + glyphs applied: ' + s.report.text);
    assert(s.openWindow && s.openWindow.type === 78, 'openWindow in state');
    H.emit('setting', 'crestsWhenBusy', 'abort'); await tick(30);
    sentToServer.length = 0;
    H.emit('apply', 'dd'); await tick(200);
    assert(sentToServer.length === 0 && last().report.level === 'error', 'abort mode blocks switch');
    H.emit('setting', 'crestsWhenBusy', 'skip'); await tick(30);
    H.emit('apply', 'dd'); await tick(400);
    assert(server.crests.get(1) && server.ep === 1 && /пропущены/.test(last().report.text), 'skip mode leaves glyphs');
    contract.active = false; contract.emit('end');
    H.emit('setting', 'crestsWhenBusy', 'bogus'); await tick(30);
    assert(settings.crestsWhenBusy === 'skip', 'invalid setting ignored');
    H.emit('setting', 'crestsWhenBusy', 'single');

    // server rejects list without known contract -> fallback + warn
    H.emit('apply', 'dd'); await tick(500);
    assert(server.crests.get(3) && !server.crests.get(1), 'dd glyphs before reject test');
    server.rejectList = true;
    H.emit('apply', 'tank'); await tick(600);
    assert(server.crests.get(1) && !server.crests.get(3) && last().report.level === 'warn', 'list rejected -> single fallback, warn: ' + last().report.text);
    server.rejectList = false;

    // manual in-game reject notice
    chat.length = 0;
    toClient('S_CREST_CHANGE_FAIL', 1, {}); await tick(30);
    assert(chat.some(m => /Набор символов не сменился/.test(m)), 'manual fail notice in chat');

    // settings / opacity / compact fit
    H.emit('setting', 'gui.opacity', 90); H.emit('setting', 'gui.idleOpacity', 40); await tick(30);
    fromBar('hover', false); assert(Math.abs(BAR().opacity - 0.4) < 1e-9, 'bar idle opacity');
    fromBar('hover', true); assert(Math.abs(BAR().opacity - 0.9) < 1e-9, 'bar hover opacity');
    H.emit('hover', false); assert(MGR().opacity === 1, 'manager not faded');
    H.emit('setting', 'gui.opacity', 5); await tick(30);
    assert(settings.gui.opacity === 30, 'opacity clamped');
    fromBar('fit', 199.4, 90.3);
    H.emit('fit', 500, 500);
    assert(BAR().content.join() === '200,91' && MGR().content === null, 'bar fit, manager ignores fit');
    fromBar('apply', 'tank'); await tick(500);
    assert(/^«tank»/.test(last().report.text), 'apply from bar');

    // перетаскивание панели за курсором
    BAR().pos = [100, 50]; global.__cursor = { x: 500, y: 300 };
    fromBar('dragStart');
    global.__cursor = { x: 530, y: 280 }; fromBar('dragMove');
    assert(BAR().pos.join() === '130,30', 'bar follows cursor: ' + BAR().pos);
    global.__cursor = { x: 600, y: 400 }; fromBar('dragMove'); fromBar('dragEnd');
    assert(BAR().pos.join() === '200,150' && settings.gui.barPosition.join() === '200,150', 'drag end saves position');
    fromBar('dragMove'); global.__cursor = { x: 0, y: 0 }; fromBar('dragMove');
    assert(BAR().pos.join() === '200,150', 'no move after drag end');
    // закрепление панели
    fromBar('toggleLock'); await tick(20);
    assert(settings.gui.barLocked === true && lastBar().options.barLocked === true, 'lock via bar button');
    global.__cursor = { x: 600, y: 400 }; fromBar('dragStart'); global.__cursor = { x: 900, y: 900 }; fromBar('dragMove'); fromBar('dragEnd');
    assert(BAR().pos.join() === '200,150', 'locked bar does not move');
    fromBar('apply', 'tank'); await tick(300);
    assert(/^«tank»/.test(last().report.text), 'locked bar still applies builds');
    run('preset', 'lock'); await tick(20);
    assert(settings.gui.barLocked === false && /откреплена/.test(chat[chat.length - 1]), 'chat lock command toggles');
    H.emit('setting', 'gui.barLocked', true); await tick(20);
    assert(settings.gui.barLocked === true, 'lock via settings');
    H.emit('setting', 'gui.barLocked', false); await tick(20);
    H.emit('dragStart'); H.emit('dragMove');
    assert(MGR().pos === undefined, 'manager drag messages ignored only move own window');

    // фон кнопок
    H.emit('setting', 'gui.buttonBgColor', '#3a1a1a'); H.emit('setting', 'gui.buttonBgOpacity', 40); H.emit('setting', 'gui.buttonBorder', false); await tick(30);
    let bo = lastBar().options;
    assert(bo.buttonBgColor === '#3a1a1a' && bo.buttonBgOpacity === 40 && bo.buttonBorder === false, 'bg settings pushed to bar');
    H.emit('setting', 'gui.buttonBgColor', 'red; x'); H.emit('setting', 'gui.buttonBgOpacity', 500); await tick(30);
    assert(settings.gui.buttonBgColor === '#3a1a1a' && settings.gui.buttonBgOpacity === 100, 'bg settings validated');
    H.emit('setting', 'gui.buttonBgColor', ''); await tick(30);
    assert(lastBar().options.buttonBgColor === '', 'bg color reset to theme');

    // rename / move / save / delete
    H.emit('rename', 'dd', 'dps'); await tick(30);
    assert(Object.keys(settings.characters['Крушитель'].builds).join() === 'tank,dps' && global.__shortcuts.has('Ctrl+Alt+2'), 'rename keeps hotkey');
    H.emit('rename', 'dps', 'tank'); await tick(30);
    assert(/уже есть/.test(last().report.text), 'rename collision rejected');
    H.emit('move', 'dps', -1); await tick(30);
    assert(Object.keys(settings.characters['Крушитель'].builds).join() === 'dps,tank', 'move up');
    H.emit('save', 'pvp'); await tick(60);
    assert(last().builds.some(b => b.name === 'pvp'), 'save from GUI');
    H.emit('save', 'dps'); await tick(60);
    assert(settings.characters['Крушитель'].builds.dps.icon === 'fist' && settings.characters['Крушитель'].builds.dps.hotkey === 'Ctrl+Alt+2', 'overwrite keeps visual props');
    H.emit('delete', 'pvp'); await tick(60);
    assert(!last().builds.some(b => b.name === 'pvp'), 'delete from GUI');
    // === parts toggles
    // пересоздаём dps с настоящим ДД-состоянием (ранее его перезаписали текущим)
    clientSends('C_LOAD_EP_PAGE', u32(2)); await tick(20);
    clientSends('C_RQ_SKILL_POLISHING_CHANGE_OPTION', u32(1102, 17110201)); await tick(20);
    clientSends('C_CREST_APPLY', Buffer.from([3, 0, 0, 0, 1])); await tick(20);
    clientSends('C_CREST_APPLY', Buffer.from([1, 0, 0, 0, 0])); await tick(20);
    wear({ 1: 2001, 3: 2003, 8: 2008 }); await tick(20);
    H.emit('save', 'dps'); await tick(40);
    H.emit('update', 'tank', { parts: { equip: false, crests: false } }); await tick(30);
    let tb = last().builds.find(b => b.name === 'tank');
    assert(tb.parts.equip === false && tb.parts.crests === false && tb.parts.talents === true && tb.match.equip === null, 'parts toggled');
    run('preset', 'dps'); await tick(500);
    sentToServer.length = 0;
    H.emit('apply', 'tank'); await tick(500);
    const sentNames = sentToServer.map(b => name(b.readUInt16LE(2)));
    assert(!sentNames.includes('C_CHANGE_EQUIP_PRESET') && !sentNames.some(n => n.startsWith('C_CREST')) && sentNames.includes('C_LOAD_EP_PAGE'), 'disabled parts not sent: ' + sentNames.join());
    assert(server.equip[1] === 2001 && server.ep === 0, 'equipment untouched, talents switched');
    H.emit('update', 'tank', { parts: { equip: true, crests: true } }); await tick(30);
    H.emit('update', 'tank', { parts: { equip: 'yes', bogus: true } }); await tick(30);
    assert(settings.characters['Крушитель'].builds.tank.parts.equip === true && !('bogus' in settings.characters['Крушитель'].builds.tank.parts), 'parts sanitized');
    // предмет пропал из сумки (в банке)
    run('preset', 'dps'); await tick(600);
    OWNED.splice(OWNED.indexOf(1003), 1); syncInv();
    H.emit('apply', 'tank'); await tick(600);
    assert(server.equip[1] === 1001 && server.equip[3] === 2003 && /нет в сумке: Предмет 1003/.test(last().report.text) && last().report.level === 'warn', 'missing item reported: ' + last().report.text);
    OWNED.push(1003); syncInv();
    H.emit('update', 'tank', { parts: { equip: false, costume: false, servant: false, cards: false, talents: false, crests: false, polish: false } }); await tick(30);
    H.emit('apply', 'tank'); await tick(100);
    assert(/не выбрано/.test(last().report.text), 'nothing selected message');
    H.emit('update', 'tank', { parts: { equip: true, costume: true, servant: true, cards: true, talents: true, crests: true, polish: true } }); await tick(30);

    // === костюмы: отдельная часть
    OWNED.push(3017); syncInv();
    const tb0 = settings.characters['Крушитель'].builds.tank;
    assert(tb0.costume && tb0.costume[17] && tb0.costume[17].dbid === '1017' && !tb0.equip[17], 'costume snapshot separate from gear');
    wear({ 17: 3017 }); await tick(20);
    H.emit('update', 'tank', { parts: { costume: false } }); await tick(20);
    H.emit('apply', 'tank'); await tick(600);
    assert(server.equip[17] === 3017 && !/костюмы/.test(last().report.text), 'costume part off: costume kept');
    H.emit('update', 'tank', { parts: { costume: true, equip: false } }); await tick(20);
    wear({ 1: 2001 }); await tick(20);
    H.emit('apply', 'tank'); await tick(600);
    assert(server.equip[17] === 1017 && server.equip[1] === 2001 && /костюмы: ок \(1\)/.test(last().report.text) && !/экипировка/.test(last().report.text), 'costume only: ' + last().report.text);
    H.emit('update', 'tank', { parts: { equip: true } }); await tick(20);
    H.emit('apply', 'tank'); await tick(600);
    assert(server.equip[1] === 1001 && /экипировка: ок/.test(last().report.text) && /костюмы: уже/.test(last().report.text), 'gear + costume report: ' + last().report.text);
    assert(last().builds.find(b => b.name === 'tank').costume === 1 && last().builds.find(b => b.name === 'tank').costumeList[0].slot === 17, 'costume in state');


    run('preset', 'part', 'dps', 'экип', 'off'); await tick(20);
    assert(settings.characters['Крушитель'].builds.dps.parts.equip === false, 'chat part command');
    run('preset', 'part', 'dps', 'equip', 'on');

    // === language
    run('preset', 'lang', 'en'); await tick(20);
    assert(settings.language === 'en' && /Interface language: English/.test(chat[chat.length - 1]), 'lang command -> en');
    run('preset', 'nosuchbuild'); await tick(20);
    assert(/Preset "nosuchbuild" not found/.test(chat[chat.length - 1]), 'english chat message: ' + chat[chat.length - 1]);
    H.emit('apply', 'tank'); await tick(600);
    assert(/^"tank": /.test(last().report.text) && !/[А-Яа-яЁё]/.test(last().report.text.replace(/Предмет \d+/g, '')), 'english report: ' + last().report.text);
    assert(last().options.language === 'en', 'language in state');
    H.emit('setting', 'language', 'de'); await tick(20);
    assert(settings.language === 'en', 'unknown language rejected');
    run('preset', 'lang', 'xx'); await tick(20);
    assert(/Example: preset lang en/.test(chat[chat.length - 1]), 'lang usage');
    H.emit('setting', 'language', 'ru'); await tick(20);
    run('preset', 'nosuchbuild'); await tick(20);
    assert(/Пресет «nosuchbuild» не найден/.test(chat[chat.length - 1]), 'back to russian');

    // === помощники
    const spawnBody = (dbid) => { const b = Buffer.alloc(20); b.writeInt32LE(7, 0); b.writeInt32LE(-5090544, 4); b.writeInt32LE(SERVANTS[dbid].id, 8); b.writeUInt32LE(dbid, 12); return b; };
    clientSends('C_REQUEST_SPAWN_SERVANT', spawnBody(724968)); await tick(30);
    H.emit('save', 'tank'); await tick(40);
    const tbs = settings.characters['Крушитель'].builds.tank;
    assert(tbs.servants && tbs.servants.length === 1 && tbs.servants[0].dbid === '724968' && tbs.servants[0].name === 'Котик', 'servant saved in build');
    assert(last().builds.find(b => b.name === 'tank').match.servant === true, 'servant matches');
    clientSends('C_REQUEST_SPAWN_SERVANT', spawnBody(725200)); await tick(30);   // другой питомец
    assert(last().builds.find(b => b.name === 'tank').match.servant === false, 'other pet -> mismatch');
    server.spawnRequests = 0;
    H.emit('apply', 'tank'); await tick(600);
    assert(server.out[0].dbid === 724968 && /помощник: ок \(1\)/.test(last().report.text) && server.spawnRequests === 1, 'apply summons saved servant: ' + last().report.text);
    H.emit('apply', 'tank'); await tick(400);
    assert(/помощник: уже/.test(last().report.text) && server.spawnRequests === 1, 'already out -> no request');
    H.emit('update', 'tank', { parts: { servant: false } }); await tick(20);
    clientSends('C_REQUEST_SPAWN_SERVANT', spawnBody(725200)); await tick(30);
    server.spawnRequests = 0;
    H.emit('apply', 'tank'); await tick(400);
    assert(server.spawnRequests === 0 && server.out[0].dbid === 725200, 'servant part off -> untouched');
    H.emit('update', 'tank', { parts: { servant: true } }); await tick(20);
    // вход в игру: вызываем помощника активного билда
    settings.characters['Крушитель'].active = 'tank';
    game.emit('leave_game'); await tick(20);
    server.out = {}; server.spawnRequests = 0;
    game.emit('enter_game'); game.emit('leave_loading_screen'); await tick(400);
    assert(server.out[0] && server.out[0].dbid === 724968 && server.spawnRequests === 1, 'servant summoned on login');
    game.emit('leave_loading_screen'); await tick(300);
    assert(server.spawnRequests === 1, 'only once per login');
    game.emit('leave_game'); await tick(20);
    server.out = {}; server.spawnRequests = 0;
    game.emit('enter_game');
    clientSends('C_REQUEST_SPAWN_SERVANT', spawnBody(724968)); await tick(20); // другой мод уже вызвал
    server.spawnRequests = 0;
    game.emit('leave_loading_screen'); await tick(400);
    assert(server.spawnRequests === 0, 'already summoned by another mod -> skip');
    H.emit('setting', 'summonOnLogin', false); await tick(20);
    game.emit('leave_game'); await tick(20); server.out = {}; server.spawnRequests = 0;
    game.emit('enter_game'); game.emit('leave_loading_screen'); await tick(400);
    assert(server.spawnRequests === 0, 'summonOnLogin off');
    H.emit('setting', 'summonOnLogin', true);

    // === скрывать панель, когда игра неактивна
    global.__focus = true;
    H.emit('setting', 'gui.hideUnfocused', true); await tick(80);
    assert(BAR().visible !== false, 'visible while game focused');
    global.__focus = false; await tick(80);
    assert(BAR().visible === false, 'hidden when game loses focus');
    MGR().focused = true; await tick(80);
    assert(BAR().visible === true, 'shown while manager window is focused');
    MGR().focused = false; await tick(80);
    assert(BAR().visible === false, 'hidden again');
    global.__focus = true; await tick(80);
    assert(BAR().visible === true && BAR().shown === 'inactive', 'shown (without stealing focus) when game is back');
    global.__focus = false; await tick(80);
    H.emit('setting', 'gui.hideUnfocused', false); await tick(80);
    assert(BAR().visible === true, 'setting off -> always visible');
    global.__focus = true;

    // === наборы карт
    const cardData = (gameId, cur) => { const b = Buffer.alloc(40); b.writeBigUInt64LE(gameId, 14); b.writeUInt32LE(7, 22); b.writeUInt32LE(cur, 26); return b; };
    rawToClient('S_CARD_DATA', cardData(123n, 5), false); await tick(20);       // чужие карты — игнор
    assert(last().current.cardPreset === null || last().current.cardPreset === undefined, 'other player card data ignored');
    server.card = 2;
    rawToClient('S_CARD_DATA', cardData(game.me.gameId, 2), false); await tick(30);
    assert(last().current.cardPreset === 2, 'own card preset from S_CARD_DATA');
    H.emit('save', 'tank'); await tick(40);
    assert(settings.characters['Крушитель'].builds.tank.cardPreset === 2, 'card preset saved in build');
    const cbody = Buffer.alloc(4); cbody.writeUInt32LE(5, 0);
    clientSends('C_CHANGE_CARD_PRESET', cbody); await tick(30);              // вручную другой набор
    assert(server.card === 5 && last().current.cardPreset === 5 && last().builds.find(b => b.name === 'tank').match.cards === false, 'manual card change tracked');
    server.cardRequests = 0;
    H.emit('apply', 'tank'); await tick(500);
    assert(server.card === 2 && server.cardRequests === 1 && /карты: ок/.test(last().report.text), 'apply switches card preset: ' + last().report.text);
    H.emit('apply', 'tank'); await tick(400);
    assert(server.cardRequests === 1 && /карты: уже/.test(last().report.text), 'already -> no packet');
    clientSends('C_CHANGE_CARD_PRESET', cbody); await tick(30);
    H.emit('update', 'tank', { parts: { cards: false } }); await tick(20);
    H.emit('apply', 'tank'); await tick(400);
    assert(server.card === 5 && !/карты/.test(last().report.text), 'cards part off -> untouched');
    H.emit('update', 'tank', { parts: { cards: true } }); await tick(20);

    // === показывать на панели
    H.emit('update', 'tank', { showOnBar: false }); await tick(30);
    assert(lastBar().builds.find(b => b.name === 'tank').showOnBar === false && settings.characters['Крушитель'].builds.tank.showOnBar === false, 'showOnBar off');
    H.emit('save', 'tank'); await tick(40);
    assert(settings.characters['Крушитель'].builds.tank.showOnBar === false, 'overwrite keeps showOnBar');
    H.emit('update', 'tank', { showOnBar: true }); await tick(20);

    // === custom icons
    const good = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20z" fill="#f00"/></svg>';
    H.emit('addIcon', 'Моя.svg', good, false, 'tank'); await tick(40);
    let ci = Object.keys(settings.customIcons);
    assert(ci.length === 1 && /^c-[0-9a-f]{10}$/.test(ci[0]) && settings.customIcons[ci[0]].name === 'Моя', 'custom icon stored');
    assert(settings.characters['Крушитель'].builds.tank.icon === ci[0] && last().customIcons[ci[0]], 'assigned to build + pushed');
    for (const bad of [
        '<svg onload="alert(1)"><path d="M0 0"/></svg>',
        '<svg><script>x</script></svg>',
        '<svg><image href="http://e/x.png"/></svg>',
        '<svg><path style="fill:url(http://e/a)" d="M0 0"/></svg>',
        '<svg><use href="file:///c:/x.svg#a"/></svg>',
        '<svg><a href="javascript:alert(1)"><path d="M0"/></a></svg>',
        '<!DOCTYPE svg><svg><path d="M0"/></svg>',
        '<svg>' + 'x'.repeat(160000) + '</svg>',
        12345 ]) {
        const before = Object.keys(settings.customIcons).length;
        H.emit('addIcon', 'evil', bad, true, null); await tick(25);
        assert(Object.keys(settings.customIcons).length === before && last().report.level === 'error', 'rejected bad svg: ' + String(bad).slice(0, 40));
    }
    H.emit('iconTint', ci[0], true); await tick(20);
    assert(settings.customIcons[ci[0]].tint === true, 'tint toggled');
    H.emit('update', 'tank', { icon: ci[0] }); await tick(20);
    H.emit('deleteIcon', ci[0]); await tick(30);
    assert(!settings.customIcons[ci[0]] && settings.characters['Крушитель'].builds.tank.icon === undefined && last().builds.find(b => b.name === 'tank').icon === 'shield', 'delete icon resets builds to default');

    // === прозрачная панель: пересоздание только панели
    H.emit('setting', 'gui.buttonBg', false); await tick(20);
    assert(settings.gui.buttonBg === false && lastBar().options.buttonBg === false, 'buttonBg off');
    const bar1 = BAR(), mgr1 = MGR();
    H.emit('setting', 'gui.transparentBg', true); await tick(300);
    assert(bar1.destroyed && BAR() !== bar1 && BAR().opts.transparent === true && BAR().opts.backgroundColor === '#00000000' && MGR() === mgr1, 'bar recreated transparent, manager kept');
    const bar2 = BAR();
    H.emit('setting', 'gui.barNoFocus', false); await tick(300);
    assert(bar2.destroyed && BAR().opts.focusable === true, 'bar recreated focusable');
    const bar3 = BAR();
    H.emit('setting', 'gui.managerOnTop', true); await tick(20);
    assert(MGR().onTop === true && BAR() === bar3, 'manager on top, bar untouched');
    H.emit('toggleBar'); await tick(30);
    assert(bar3.destroyed && !BAR() && last().barOpen === false, 'toggle bar off');
    H.emit('toggleBar'); await tick(30);
    assert(BAR() && last().barOpen === true, 'toggle bar on');
    fromBar('close'); await tick(30);
    assert(!BAR(), 'bar closed from bar');
    run('preset', 'bar'); await tick(30);
    assert(BAR(), 'chat command opens bar');
    fromBar('openManager'); await tick(20);
    H.emit('close'); await tick(30);
    assert(!MGR(), 'manager closed');
    run('preset', 'gui'); await tick(30);
    assert(MGR(), 'gui command opens manager');
    // ---- конец боя обновляет панель, нажатие на панели не глотается молча
    game.me.inCombat = true; game.me.emit('enter_combat'); await tick(200);
    assert(lastBar().inCombat === true, 'enter_combat pushes state');
    game.me.inCombat = false; game.me.emit('leave_combat'); await tick(200);
    assert(lastBar().inCombat === false, 'leave_combat pushes state');
    game.me.inCombat = true; MGR().close(); await tick(30); chat.length = 0;
    fromBar('apply', 'tank'); await tick(50);
    assert(chat.some(t => /В бою/.test(t)), 'bar click in combat explains in chat when manager closed');
    game.me.inCombat = false; run('preset', 'gui'); await tick(30);
    // ---- Toolbox снимает таймеры при leave_game: панель должна продолжать обновляться
    H.emit('apply', 'tank'); await tick(5);        // переключение в процессе, push запланирован
    game.emit('leave_game'); await tick(30);
    game.emit('enter_game'); await tick(80);
    const barsBefore = BAR().webContents.sent.length;
    H.emit('apply', 'dps'); await tick(400);
    assert(BAR().webContents.sent.length > barsBefore && !/уже идёт/.test(last().report.text), 'bar keeps updating after timers cleared on leave_game');
    const actives = lastBar().builds.filter(b => b.active).map(b => b.name);
    assert(!actives.includes('tank') || actives.includes('dps'), 'active frame follows applied build');
    // ---- панель только на персонаже: на экране выбора персонажа спрятана
    assert(BAR() && BAR().visible !== false, 'bar visible in game');
    game.emit('leave_game'); await tick(30);
    assert(BAR() && BAR().visible === false, 'bar hidden on character select');
    game.emit('enter_game'); await tick(80);
    assert(BAR().visible === true && BAR().shown === 'inactive', 'bar shown again on character');
    // ---- сторож панели
    const G = [...global.__presetSwitchGuis][0];
    const wd0 = BAR();
    wd0.emit('unresponsive'); await tick(400);
    assert(wd0.destroyed && BAR() && BAR() !== wd0, 'unresponsive bar is recreated');
    G.revivedAt = 0;
    const wd1 = BAR(); wd1.noPong = true;
    const lastPing = () => wd1.webContents.sent.filter(x => x[0] === 'ping').pop()[1];
    G.heartbeat(); fromBar('pong', lastPing(), true, 'visible');
    G.heartbeat(); fromBar('pong', lastPing(), false, 'hidden');
    G.heartbeat(); fromBar('pong', lastPing(), false, 'hidden');
    assert(wd1.invalidated === 1 && !wd1.destroyed, 'not painting: repaint first');
    G.heartbeat(); fromBar('pong', lastPing(), false, 'hidden');
    G.heartbeat(); fromBar('pong', lastPing(), false, 'hidden'); await tick(400);
    assert(wd1.destroyed && BAR() !== wd1, 'still not painting: bar recreated');
    G.revivedAt = 0;
    const wd2 = BAR(); wd2.noPong = true;
    G.heartbeat(); G.heartbeat(); G.heartbeat(); assert(!wd2.destroyed, 'two missed pongs tolerated');
    G.heartbeat(); await tick(400);
    assert(wd2.destroyed && BAR() !== wd2, 'no pong: bar recreated');
    G.revivedAt = 0; G.reviveLog = [];
    // ---- вид кнопок: настройки проверяются и уходят в окна
    H.emit('setting', 'gui.activeBorderColor', '#4fb3ff'); H.emit('setting', 'gui.iconPadding', 6); H.emit('setting', 'gui.radius', 99); H.emit('setting', 'gui.iconColor', 'red'); await tick(30);
    assert(lastBar().options.activeBorderColor === '#4fb3ff' && lastBar().options.iconPadding === 6 && lastBar().options.radius === 30 && lastBar().options.iconColor === '', 'look options validated and pushed');
    H.emit('setting', 'gui.iconPadding', -1); await tick(20);
    assert(settings.gui.iconPadding === -1, 'icon padding auto');
    // ---- тень иконки и отладка панели
    H.emit('setting', 'gui.iconShadow', false); await tick(30);
    assert(lastBar().options.iconShadow === false && settings.gui.iconShadow === false, 'icon shadow off');
    H.emit('setting', 'gui.iconShadow', true); await tick(30);
    const LOG = require('path').join(MOD, 'bar-debug.log');
    try { require('fs').unlinkSync(LOG); } catch (_) {}
    chat.length = 0; run('preset', 'bardebug', 'on'); await tick(40);
    assert(settings.gui.barDebug === true && lastBar().options.barDebug === true && chat.some(t => /bar-debug\.log/.test(t)), 'bardebug on');
    fromBar('apply', 'tank'); await tick(200);
    fromBar('dbg', '12:00:00 pointerdown button "tank"'); await tick(20);
    let logText = require('fs').readFileSync(LOG, 'utf8');
    assert(/=== bar debug ON/.test(logText) && /<- bar: apply \["tank"\]/.test(logText) && /-> state #\d+/.test(logText) && /bar page: 12:00:00 pointerdown/.test(logText), 'debug log records clicks, states, page events');
    chat.length = 0; run('preset', 'bartest'); await tick(20);
    assert(chat.some(t => /^bar: visible=/.test(t)) && BAR().webContents.sent.some(x => x[0] === 'diag'), 'bartest snapshot + page diag request');
    fromBar('diag', 'visibility=visible hit-test=button OK'); await tick(20);
    assert(chat.some(t => /bar page: page answered/.test(t)), 'bartest page answer in chat');
    chat.length = 0; run('preset', 'bartest'); await tick(3000 / 1 + 200);
    assert(chat.some(t => /NO ANSWER/.test(t)), 'bartest reports frozen page');
    const bOld = BAR(); run('preset', 'barreset'); await tick(400);
    assert(bOld.destroyed && BAR() && BAR() !== bOld, 'barreset recreates bar');
    H.emit('setting', 'gui.barDebug', false); await tick(30);
    assert(settings.gui.barDebug === false && /=== bar debug OFF/.test(require('fs').readFileSync(LOG, 'utf8')), 'debug off from settings');
    require('fs').unlinkSync(LOG);
    // ---- залипшая мышь: сброс ввода по сигналу страницы и при показе панели
    const G2 = [...global.__presetSwitchGuis][0];
    fromBar('inputStuck'); await tick(20);
    G2.hideFocus = true; G2.applyBarVisibility(); G2.hideFocus = false; G2.applyBarVisibility();
    assert(BAR().visible === true, 'bar shown again after focus loss');
    // свечение и рамка: у обычных кнопок и у включённого пресета отдельно, рамка не зависит от фона
    H.emit('setting', 'gui.normalGlow', 'always'); H.emit('setting', 'gui.glowColor', '#ff0000'); H.emit('setting', 'gui.activeGlow', false); H.emit('setting', 'gui.activeGlowColor', '#00ff00');
    H.emit('setting', 'gui.normalGlow', 'bogus'); H.emit('setting', 'gui.buttonBorder', true); H.emit('setting', 'gui.buttonBg', false); H.emit('setting', 'gui.borderWidth', 3); await tick(30);
    let go = lastBar().options;
    assert(go.normalGlow === 'always' && go.glowColor === '#ff0000' && go.activeGlow === false && go.activeGlowColor === '#00ff00', 'glow settings separate for normal and active');
    assert(go.buttonBg === false && go.buttonBorder === true && go.borderWidth === 3, 'border settings stay with background off');
    for (const [k, v] of [['normalGlow', 'hover'], ['glowColor', ''], ['activeGlow', true], ['activeGlowColor', ''], ['buttonBg', true], ['borderWidth', 1]]) H.emit('setting', 'gui.' + k, v);
    await tick(30);
    // ---- команды чата по именам пресетов, регистр, защита при применении чужого пресета
    const KB0 = () => settings.characters['Крушитель'].builds;
    // Пресет включается только через /8 preset <имя> (регистр не важен); отдельных команд по именам нет
    run('preset', 'copy', 'tank', 'Танк'); await tick(30);
    assert(!commands.has('танк') && !commands.has('tank') && !commands.has('dd') && commands.get('pet')() === 'other-mod', 'no chat commands per preset name');
    assert(commands.has('preset') && !commands.has('build') && !commands.has('билд') && !commands.has('пресет'), 'only the preset chat command');
    chat.length = 0; run('preset', 'танк'); await tick(300);
    assert(settings.characters['Крушитель'].active === 'Танк', 'preset name is case-insensitive (Cyrillic)');
    run('preset', 'TANK'); await tick(300);
    assert(settings.characters['Крушитель'].active === 'tank', 'preset name is case-insensitive');
    H.emit('delete', 'Танк'); await tick(30);
    // Символы чужого класса: не выключаем свои
    const savedCrests = KB0().tank.crests;
    KB0().dps.crests = [990001, 990002, 990003];
    const polishSaved = KB0().dps.polish; KB0().dps.polish = { 1104: 991104 };
    sendCrestInfo(); await tick(30);
    chat.length = 0; sentToServer.length = 0;
    run('preset', 'dps'); await tick(400);
    const sentN = sentToServer.map(b => name(b.readUInt16LE(2)));
    assert(!sentN.includes('C_CREST_APPLY_LIST') && !sentN.includes('C_CREST_APPLY') && !sentN.includes('C_RQ_SKILL_POLISHING_CHANGE_OPTION'), 'foreign glyphs/advancements are not applied: ' + sentN.join(','));
    assert(/символы: пропущены/.test(last().report.text) && /нет у персонажа/.test(last().report.text), 'report explains skipped parts: ' + last().report.text);
    KB0().dps.crests = savedCrests; KB0().dps.polish = polishSaved;
    // горячую клавишу можно убрать, даже если горячие клавиши выключены
    H.emit('setting', 'hotkeysEnabled', false); H.emit('update', 'tank', { hotkey: '' }); await tick(30);
    assert(!KB0().tank.hotkey, 'hotkey cleared while hotkeys are disabled');
    H.emit('update', 'tank', { hotkey: 'Ctrl+Alt+1' }); H.emit('setting', 'hotkeysEnabled', true); await tick(30);
    // вид включённого пресета
    // вид включённого пресета — независимо от обычной кнопки
    H.emit('setting', 'gui.buttonBg', false); H.emit('setting', 'gui.activeButtonBg', true); H.emit('setting', 'gui.activeBgOpacity', 40);
    H.emit('setting', 'gui.activeButtonBorder', 'bogus'); H.emit('setting', 'gui.activeBorderWidth', 3); H.emit('setting', 'gui.activeBgColor', '#112233'); await tick(30);
    const lo = lastBar().options;
    assert(lo.buttonBg === false && lo.activeButtonBg === true && lo.activeBgOpacity === 40 && lo.activeButtonBorder === true && lo.activeBorderWidth === 3 && lo.activeBgColor === '#112233', 'active preset look is independent of normal buttons');
    H.emit('setting', 'gui.buttonBg', true); await tick(20);
    assert(lastBar().options.activeButtonBg === true && settings.gui.activeBgOpacity === 40, 'turning normal background on does not change the active one');
    for (const [k, v] of [['activeBgOpacity', 100], ['activeBorderWidth', 1], ['activeBgColor', '']]) H.emit('setting', 'gui.' + k, v);
    await tick(20);
    // ---- копирование пресета
    const KB = () => settings.characters['Крушитель'].builds;
    const MGR0 = MGR(); MGR0.webContents.sent.length = 0;
    H.emit('copy', 'tank'); await tick(40);
    assert(KB()['tank-2'] && !KB()['tank-2'].hotkey && KB()['tank-2'].equip && JSON.stringify(KB()['tank-2'].equip) === JSON.stringify(KB().tank.equip) && KB()['tank-2'] !== KB().tank, 'copy: deep clone without hotkey');
    assert(Object.keys(KB()).indexOf('tank-2') === Object.keys(KB()).indexOf('tank') + 1, 'copy placed right after source');
    assert(MGR0.webContents.sent.some(x => x[0] === 'openEditor' && x[1] === 'tank-2'), 'copy opens editor of the copy');
    KB()['tank-2'].equip.zzz = 1;
    assert(!('zzz' in KB().tank.equip), 'copy independent of source'); delete KB()['tank-2'].equip.zzz;
    chat.length = 0; run('preset', 'copy', 'dps', 'dps-boss'); await tick(20);
    assert(KB()['dps-boss'] && /dps-boss/.test(chat.join(' ')), 'chat copy with name');
    run('preset', 'copy', 'dps', 'dps-boss'); await tick(20);
    assert(/уже есть/.test(chat[chat.length - 1]), 'chat copy refuses taken name');
    // ---- выгрузка и загрузка
    const fsx = require('fs'), os = require('os'), px = require('path');
    const TMP = fsx.mkdtempSync(px.join(os.tmpdir(), 'bs-'));
    const inst0 = [...global.__presetSwitchGuis][0].core;
    const backup = inst0.exportBackup();
    assert(backup.format === 'preset-switch' && backup.kind === 'backup' && backup.characters['Крушитель'].builds.tank && backup.learned && backup.customIcons, 'backup contents');
    const bf = px.join(TMP, 'b.json');
    assert(/Резервная копия сохранена/.test(inst0.writeExport(bf, backup)), 'backup written');
    const before = Object.keys(KB()).length;
    const learnedBefore = JSON.stringify(settings.learned);
    let r = inst0.importFile(bf);
    assert(r.ok && Object.keys(KB()).length === before * 2 && KB()['tank-3'] && /Переименованы/.test(r.text) && JSON.stringify(settings.learned) === learnedBefore, 'backup import merges with -N names, keeps learned: ' + r.text);
    assert(KB().tank.hotkey && !KB()['tank-3'].hotkey, 'imported copy does not duplicate hotkey');
    for (const k of Object.keys(KB())) if (/-\d$/.test(k) && k !== 'tank-2') delete KB()[k];
    delete KB()['tank-2']; delete KB()['dps-boss'];
    // один пресет: свой персонаж — всё; другой персонаж — без экипировки и помощника
    const one = inst0.exportPreset('tank');
    assert(one.kind === 'preset' && one.preset.name === 'tank' && one.preset.data.equip && !one.preset.hotkey && one.character === 'Крушитель', 'preset export');
    const pf = px.join(TMP, 'p.json'); inst0.writeExport(pf, one);
    r = inst0.importFile(pf);
    assert(r.ok && KB()['tank-2'] && KB()['tank-2'].equip && !KB()['tank-2'].hotkey, 'preset import on same character keeps gear');
    delete KB()['tank-2'];
    const other = JSON.parse(fsx.readFileSync(pf, 'utf8')); other.character = 'Чужой'; other.class = 'warrior'; game.me.class = 'brawler'; other.preset.data.crests = [1, 2]; other.preset.data.polish = { 1104: 17112002 };
    fsx.writeFileSync(pf, JSON.stringify(other));
    r = inst0.importFile(pf);
    assert(r.ok && KB()['tank-2'] && !KB()['tank-2'].equip && !KB()['tank-2'].servants && !KB()['tank-2'].crests && !KB()['tank-2'].polish && /не перенесены/.test(r.text) && /другого класса/.test(r.text), 'preset from another character and class: no gear, servant, glyphs, advancements: ' + r.text);
    delete KB()['tank-2'];
    // враждебный файл
    const evil = { format: 'preset-switch', version: 1, kind: 'preset', character: 'Крушитель',
        preset: { name: '../../x<script>', icon: 'c-deadbeef00', hotkey: 'Ctrl+A', color: 'red;}', parts: { equip: 'yes', crests: false, bogus: true },
            data: { equip: { 1: { dbid: '1; DROP', id: 1 }, 3: { dbid: '123', id: 5, crystals: [1, 'x'], name: 'ok' } }, crests: [1, -5, 'a'], epPreset: 99, polish: { 1: 2, x: 3 }, servants: [{ dbid: 'abc', id: 1 }], cardPreset: 2, evil: 'x' } },
        icons: { 'c-deadbeef00': { name: 'x', svg: '<svg><script>alert(1)</script></svg>' } } };
    fsx.writeFileSync(pf, JSON.stringify(evil));
    const iconsBefore = Object.keys(settings.customIcons).length;
    r = inst0.importFile(pf);
    const ev = Object.entries(KB()).find(([k]) => k.startsWith('______x'));
    assert(r.ok && ev && /^[\wа-яё-]{1,24}$/i.test(ev[0]), 'evil name sanitized: ' + (ev && ev[0]));
    const eb = ev[1];
    assert(Object.keys(eb.equip).join() === '3' && eb.equip[3].crystals.join() === '1' && eb.crests.join() === '1' && eb.epPreset === undefined && JSON.stringify(eb.polish) === '{"1":2}' && eb.servants.length === 0 && !('evil' in eb) && !eb.hotkey && !('color' in eb) && eb.parts.crests === false && !('equip' in eb.parts) && !('bogus' in eb.parts), 'evil fields dropped');
    assert(Object.keys(settings.customIcons).length === iconsBefore, 'unsafe icon not imported');
    delete KB()[ev[0]];
    fsx.writeFileSync(pf, 'not json'); r = inst0.importFile(pf); assert(!r.ok && /JSON/.test(r.text), 'bad json rejected');
    fsx.writeFileSync(pf, JSON.stringify({ format: 'other' })); r = inst0.importFile(pf); assert(!r.ok && /не файл пресетов/.test(r.text), 'foreign format rejected');
    fsx.writeFileSync(pf, JSON.stringify({ format: 'preset-switch', version: 99, kind: 'backup' })); r = inst0.importFile(pf); assert(!r.ok && /новой версией/.test(r.text), 'newer version rejected');
    // выученные пакеты из копии — только недостающие
    const bk = inst0.exportBackup(); bk.characters = {}; bk.shared = { builds: {} };
    bk.learned.polish['424242'] = { off: 4, hex: 'abcd' }; bk.learned.polish['424243'] = { off: 4, hex: 'zz!!' };
    const firstEp = Object.keys(bk.learned.epPages)[0]; const origEp = JSON.stringify(settings.learned.epPages[firstEp]); bk.learned.epPages[firstEp] = { off: 4, hex: 'ff' };
    fsx.writeFileSync(bf, JSON.stringify(bk)); r = inst0.importFile(bf);
    assert(r.ok && settings.learned.polish['424242'] && !settings.learned.polish['424243'] && JSON.stringify(settings.learned.epPages[firstEp]) === origEp, 'learned packets: only missing and valid added');
    delete settings.learned.polish['424242'];
    // команды чата: backup / export / import в папке backups мода
    chat.length = 0; run('preset', 'backup'); run('preset', 'export', 'tank'); await tick(20);
    const BK = path.join(MOD, 'backups');
    const files = fsx.readdirSync(BK);
    assert(files.some(f => f.startsWith('presets-backup_')) && files.some(f => f.startsWith('preset_tank_')), 'chat backup/export write files');
    run('preset', 'import', files.find(f => f.startsWith('preset_tank_'))); await tick(20);
    assert(KB()['tank-2'] && /загружен/.test(chat[chat.length - 1]), 'chat import from backups dir');
    delete KB()['tank-2'];
    fsx.rmSync(BK, { recursive: true }); fsx.rmSync(TMP, { recursive: true });
    H.emit('ready'); await tick(30);
    // ---- общие билды
    const K = () => settings.characters['Крушитель'];
    H.emit('scope', 'tank', 'shared'); await tick(30);
    const sh = settings.shared.builds.tank;
    assert(sh && !K().builds.tank && sh.perChar['Крушитель'] && sh.perChar['Крушитель'].equip && !sh.perChar['Крушитель'].icon && sh.parts, 'char -> shared moves build');
    let tbState = last().builds.find(b => b.name === 'tank');
    assert(tbState && tbState.scope === 'shared' && !tbState.unsaved && Object.keys(K().builds)[0] === 'dps' && last().builds[0].name === 'dps', 'shared listed after char builds');
    game.me.name = 'Второй'; H.emit('ready'); await tick(30);
    assert(last().builds.map(b => b.name).join() === 'tank' && last().builds[0].unsaved && !last().builds[0].active, 'other char sees only shared, unsaved');
    sentToServer.length = 0; H.emit('apply', 'tank'); await tick(100);
    assert(sentToServer.length === 0 && /не сохранён/.test(last().report.text), 'unsaved shared apply refused');
    run('preset', 'save', 'tank'); await tick(40);
    assert(sh.perChar['Второй'] && !(settings.characters['Второй'].builds.tank) && !last().builds[0].unsaved, 'save on 2nd char fills perChar');
    H.emit('update', 'tank', { icon: 'fist' }); await tick(20);
    assert(sh.icon === 'fist', 'common props shared');
    run('preset', 'save', 'dps'); await tick(40);
    game.me.name = 'Крушитель'; H.emit('ready'); await tick(30);
    assert(last().builds.find(b => b.name === 'tank').icon === 'fist' && last().builds.map(b => b.name).join() === 'dps,tank', 'first char sees shared icon, own dps');
    H.emit('scope', 'dps', 'shared'); await tick(30);
    assert(K().builds.dps && !settings.shared.builds.dps && /Второй/.test(last().report.text), 'scope clash with other char refused');
    H.emit('rename', 'dps', 'tank'); await tick(30);
    assert(K().builds.dps, 'rename into shared name refused');
    H.emit('scope', 'tank', 'char'); await tick(30);
    assert(!settings.shared.builds.tank && K().builds.tank.icon === 'fist' && K().builds.tank.equip && settings.characters['Второй'].builds.tank && settings.characters['Второй'].builds.tank.icon === 'fist', 'shared -> char splits per character');
    MGR().close(); BAR().close();
    game.emit('leave_game'); await tick(30);
    assert(global.__shortcuts.size === 0, 'hotkeys released on leave_game');
    // Миграция: любой несовпадающий номер — сохранённое поверх значений по умолчанию, старые ключи отбрасываются
    const mg = migrate(15, 3, { panel: {}, delay: 700, gui: { compact: true, theme: 'graphite', size: [700, 900] }, characters: { X: { builds: { t: { icon: 'shield' } } } }, shared: { builds: { s: {} } }, learned: { epPages: { 0: { off: 4, hex: '00' } } } });
    assert(!('panel' in mg) && !('compact' in mg.gui) && mg.gui.theme === 'graphite' && mg.gui.size[0] === 700 && mg.gui.radius === 10 && mg.delay === 700 && mg.characters.X.builds.t.icon === 'shield' && mg.shared.builds.s && mg.learned.epPages[0].hex === '00' && mg.learned.polish && mg.language === 'ru', 'migration keeps presets and settings, drops legacy keys');
    // Версия 2: «как у обычной» у включённого пресета заменяется значениями обычной кнопки
    const m2 = migrate(1, 2, { gui: { buttonBg: false, buttonBgColor: '#000000', buttonBgOpacity: 60, borderWidth: 2, iconColor: '#ffffff', activeButtonBg: 'on', activeButtonBorder: 'same', activeBgOpacity: -1, activeBorderWidth: 0, activeBgColor: '', activeIconColor: '' } });
    assert(m2.gui.activeButtonBg === true && m2.gui.activeButtonBorder === false && m2.gui.activeBgOpacity === 60 && m2.gui.activeBorderWidth === 2 && m2.gui.activeBgColor === '#000000' && m2.gui.activeIconColor === '#ffffff', 'migration v2 keeps the active preset look');
    const m2b = migrate(1, 2, { gui: { activeButtonBg: 'same', activeButtonBorder: 'off' } });
    assert(m2b.gui.activeButtonBg === true && m2b.gui.activeButtonBorder === false && m2b.gui.activeBgOpacity === 100 && m2b.gui.activeBorderWidth === 1, 'migration v2 defaults');
    // Версия 3: прежний общий переключатель свечения и цвет рамки = цвет свечения; без фона рамки не было
    const m3 = migrate(2, 3, { gui: { glow: false, buttonBg: false, buttonBorder: true, activeBorderColor: '#4fb3ff' } });
    assert(m3.gui.normalGlow === 'off' && m3.gui.activeGlow === false && m3.gui.activeGlowColor === '#4fb3ff' && m3.gui.buttonBorder === false && !('glow' in m3.gui), 'migration v3 keeps the look');
    const m3b = migrate(1, 3, { gui: { activeButtonBg: 'same' } });
    assert(m3b.gui.normalGlow === 'hover' && m3b.gui.activeGlow === true && m3b.gui.activeButtonBg === true, 'migration 1 -> 3');
    assert(migrate(null, 1).gui.barDebug === false && typeof migrate(null, 1).shared.builds === 'object', 'fresh defaults');
    // ---- смена канала как новое соединение: новый экземпляр мода забирает окна у старого
    game.emit('enter_game'); await tick(80);
    run('preset', 'bar'); await tick(30);
    const oldBar = BAR();
    const game2 = Object.assign(new EventEmitter(), { isIngame: true });
    game2.me = Object.assign(new EventEmitter(), { name: 'Крушитель', inCombat: false, alive: true, gameId: game.me.gameId, is: game.me.is });
    game2.initialize = n => { if (n === 'contract') game2.contract = contract; if (n === 'inventory') game2.inventory = inventory; };
    const mod2 = Object.create(mod);
    mod2.game = game2;
    const chat2 = [];
    mod2.command = { message: m => chat2.push(m), add() {} };
    const inst2 = new PresetSwitch(mod2);
    game2.emit('enter_game'); await tick(100);
    assert(oldBar.destroyed && BAR() && BAR() !== oldBar, 'new connection takes over the bar');
    const n2 = chat2.length; game2.me.inCombat = true;
    fromBar('apply', 'tank'); await tick(50);
    assert(chat2.length > n2, 'bar of new connection reaches the new instance');
    game2.me.inCombat = false;
    // другой клиент с другим персонажем окна не отбирает
    const game3 = Object.assign(new EventEmitter(), { isIngame: true, initialize() {} });
    game3.me = Object.assign(new EventEmitter(), { name: 'Твинк', inCombat: false, alive: true, gameId: 1n, is: () => false });
    const mod3 = Object.create(mod); mod3.game = game3; mod3.command = { message() {}, add() {} };
    const barT = BAR();
    const inst3 = new PresetSwitch(mod3);
    game3.emit('enter_game'); await tick(100);
    assert(!barT.destroyed, 'other character on another client keeps its own windows');
    inst2.destructor(); inst3.destructor(); instance.destructor();
    for (const t of timeouts) clearTimeout(t);
})();
