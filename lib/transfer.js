'use strict';

/*
 * Выгрузка и загрузка пресетов (резервная копия, перенос, обмен).
 *
 * Формат файла (JSON):
 *   { format: 'preset-switch', version: 1, kind: 'backup' | 'preset', modVersion, exportedAt, character, ... }
 *   kind 'backup' — всё: пресеты всех персонажей, общие пресеты, свои иконки, выученные пакеты;
 *   kind 'preset' — один пресет: { preset: { name, ...общие поля, data: содержимое персонажа }, icons }.
 *
 * Файл мог прийти от другого человека, поэтому при загрузке всё проверяется по белому списку:
 * неизвестные поля выбрасываются, числа и строки проверяются, SVG проверяет lib/gui.js.
 */

const FORMAT = 'preset-switch'; // файлы прежней версии (build-switcher) тоже принимаются
const VERSION = 1;
const MAX_FILE = 8 * 1024 * 1024;
const PARTS = ['equip', 'costume', 'servant', 'cards', 'talents', 'crests', 'polish'];
const NAME_MAX = 24;
const NAME_BAD = /[^\wа-яё-]/gi;

const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : null);
const DBID = /^\d{1,20}$/;
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// Предметы экипировки или костюмов: слот -> { id, dbid, passivitySet, crystals, name }
function cleanItems(v) {
    if (!plain(v)) return undefined;
    const out = {};
    for (const [slot, it] of Object.entries(v)) {
        if (!/^\d{1,2}$/.test(slot) || !plain(it) || !DBID.test(String(it.dbid))) continue;
        out[slot] = {
            id: isInt(it.id, 0, 2 ** 31) ? it.id : 0,
            dbid: String(it.dbid),
            passivitySet: isInt(it.passivitySet, 0, 2 ** 31) ? it.passivitySet : 0,
            crystals: Array.isArray(it.crystals) ? it.crystals.filter(c => isInt(c, 1, 2 ** 31)).slice(0, 8) : [],
            name: str(it.name, 120)
        };
    }
    return out;
}

// Содержимое пресета для одного персонажа
function cleanSnapshot(v) {
    if (!plain(v)) return {};
    const out = {};
    if (typeof v.savedAt === 'number' && Number.isFinite(v.savedAt)) out.savedAt = v.savedAt;
    if (Array.isArray(v.crests)) out.crests = v.crests.filter(c => isInt(c, 1, 2 ** 31)).slice(0, 300);
    if (isInt(v.epPreset, 0, 15)) out.epPreset = v.epPreset;
    if (plain(v.polish)) {
        out.polish = {};
        for (const [g, id] of Object.entries(v.polish)) if (/^\d{1,9}$/.test(g) && isInt(id, 1, 2 ** 31)) out.polish[g] = id;
    }
    const equip = cleanItems(v.equip), costume = cleanItems(v.costume);
    if (equip) out.equip = equip;
    if (costume) out.costume = costume;
    if (Array.isArray(v.servants)) {
        out.servants = v.servants.filter(sv => plain(sv) && DBID.test(String(sv.dbid)) && isInt(sv.id, 0, 2 ** 31)).slice(0, 5)
            .map(sv => ({ id: sv.id, dbid: String(sv.dbid), type: isInt(sv.type, 0, 20) ? sv.type : 0, name: str(sv.name, 60) || '' }));
    }
    if (isInt(v.cardPreset, 0, 30)) out.cardPreset = v.cardPreset;
    return out;
}

// Общие поля пресета: вид, клавиша, части
function cleanCommon(v, { keepHotkey = true } = {}) {
    if (!plain(v)) return {};
    const out = {};
    if (typeof v.icon === 'string' && /^[a-z0-9-]{1,24}$/.test(v.icon)) out.icon = v.icon;
    if (typeof v.color === 'string' && /^(#[0-9a-f]{6})?$/i.test(v.color)) out.color = v.color;
    if (keepHotkey && typeof v.hotkey === 'string' && /^[\w+]{1,40}$/.test(v.hotkey)) out.hotkey = v.hotkey;
    if (typeof v.showOnBar === 'boolean') out.showOnBar = v.showOnBar;
    if (plain(v.parts)) {
        out.parts = {};
        for (const p of PARTS) if (typeof v.parts[p] === 'boolean') out.parts[p] = v.parts[p];
    }
    return out;
}

// Пресет персонажа целиком (общие поля + содержимое в одном объекте, как в config.json)
const cleanCharPreset = (v, opts) => Object.assign(cleanSnapshot(v), cleanCommon(v, opts));

// Выученные пакеты: { off, hex } (+ поля шаблонов)
function cleanCap(v, extra = []) {
    if (!plain(v) || !isInt(v.off, 0, 64) || typeof v.hex !== 'string' || !/^[0-9a-f]{0,512}$/i.test(v.hex)) return null;
    const out = { off: v.off, hex: v.hex.toLowerCase() };
    for (const k of extra) if (Number.isInteger(v[k])) out[k] = v[k];
    return out;
}
function cleanLearned(v) {
    const out = { epPages: {}, epTemplate: null, polish: {}, polishTemplate: null, polishListRequest: null };
    if (!plain(v)) return out;
    if (plain(v.epPages)) for (const [k, c] of Object.entries(v.epPages)) { const x = cleanCap(c); if (x && /^\d{1,2}$/.test(k)) out.epPages[k] = x; }
    if (plain(v.polish)) for (const [k, c] of Object.entries(v.polish)) { const x = cleanCap(c); if (x && /^\d{1,10}$/.test(k)) out.polish[k] = x; }
    out.epTemplate = cleanCap(v.epTemplate, ['delta']);
    out.polishTemplate = cleanCap(v.polishTemplate, ['idOff', 'groupOff', 'group']);
    out.polishListRequest = cleanCap(v.polishListRequest);
    return out;
}

// Имя: только разрешённые символы, до 24
function cleanName(name) {
    const n = String(name || '').replace(NAME_BAD, '_').slice(0, NAME_MAX);
    return n || 'preset';
}
// Свободное имя: name, name-2, name-3… (обрезая основу, чтобы влезть в 24 символа)
function uniqueName(name, taken) {
    const base = cleanName(name);
    if (!taken(base)) return base;
    for (let i = 2; i < 1000; i++) {
        const suffix = `-${i}`;
        const n = base.slice(0, NAME_MAX - suffix.length) + suffix;
        if (!taken(n)) return n;
    }
    return null;
}

// Разбор файла: возвращает { ok, data } или { ok: false, error } (error — ключ перевода)
function parse(text) {
    if (typeof text !== 'string' || text.length > MAX_FILE) return { ok: false, error: 'Файл слишком большой.' };
    let data;
    try { data = JSON.parse(text.replace(/^﻿/, '')); } catch (_) { return { ok: false, error: 'Это не файл пресетов: не удалось прочитать JSON.' }; }
    if (!plain(data) || (data.format !== FORMAT && data.format !== 'build-switcher')) return { ok: false, error: 'Это не файл пресетов Preset Switch.' };
    if (!isInt(data.version, 1, 1000) || data.version > VERSION) return { ok: false, error: 'Файл сделан более новой версией мода. Обновите мод.' };
    if (data.kind !== 'backup' && data.kind !== 'preset') return { ok: false, error: 'Это не файл пресетов Preset Switch.' };
    return { ok: true, data };
}

// Имя файла по умолчанию
function fileName(kind, label) {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`;
    const safe = String(label || '').replace(/[^\wа-яё-]/gi, '_').slice(0, 30);
    return kind === 'backup' ? `presets-backup_${stamp}.json` : `preset_${safe || 'preset'}_${stamp}.json`;
}

module.exports = { FORMAT, VERSION, PARTS, cleanSnapshot, cleanCommon, cleanCharPreset, cleanLearned, cleanName, uniqueName, parse, fileName, plain };
