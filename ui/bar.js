'use strict';

/* Панель кнопок пресетов поверх игры. */
/* global $, el, tr, send, handlers, colorOf, applyLook, collectStatic, setLanguage, installIcons, installCustomIcons, iconEl */

installIcons();
collectStatic(['bar']);

let state = null;

function render(s) {
    state = s;
    dbgState(s);
    const o = s.options;
    setLanguage(o.language || 'ru');
    applyLook(o);
    installCustomIcons(s.customIcons);
    document.body.classList.toggle('transparent', !!o.transparentBg);
    document.body.classList.toggle('busy', s.busy);
    // Замок: закрытая дужка — панель закреплена
    document.body.classList.toggle('locked', !!o.barLocked);
    $('b-lock').classList.toggle('on', !!o.barLocked);
    $('b-lock').title = tr(o.barLocked ? 'Панель закреплена — нажмите, чтобы открепить' : 'Закрепить панель');
    $('b-lock-arc').setAttribute('d', o.barLocked ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 8 0');

    const box = $('bar');
    box.textContent = '';
    applyBarLook(box, o);
    // Прозрачность прозрачной панели делает страница (см. applyOpacity в lib/gui.js)
    document.body.style.setProperty('--op-full', String((o.opacity || 100) / 100));
    document.body.style.setProperty('--op-idle', String(Math.min(o.opacity || 100, o.idleOpacity || 100) / 100));

    const shown = s.builds.filter(b => b.showOnBar !== false);
    if (!shown.length) {
        const empty = el('button', { class: 'bar-empty' }, !s.character ? tr('Зайдите в игру') : (s.builds.length ? tr('Все пресеты скрыты с панели') : tr('Нет пресетов')));
        empty.__act = () => send('openManager');
        box.append(empty);
    }
    const blocked = s.busy || (s.inCombat && o.blockInCombat);
    for (const b of shown) {
        const title = [tr('Включить «{name}»', { name: b.name })];
        if (b.hotkey) title.push(b.hotkey);
        if (s.inCombat && o.blockInCombat) title.push(tr('недоступно в бою'));
        // Решение «можно ли» принимает мод: панель могла не получить свежее состояние (например, конец боя)
        const btn = barButton(b, o, { blocked, title: title.join(' · ') });
        btn.__act = () => send('apply', b.name);
        box.append(btn);
    }
    requestAnimationFrame(fit);
}

// Подгоняем окно под кнопки — без полос прокрутки
function fit() {
    if (!state) return;
    const r = $('wrap').getBoundingClientRect();
    const z = (state.options.zoom || 100) / 100;
    send('fit', Math.max(r.width, 40) * z, Math.max(r.height, 30) * z);
}

// ---------------------------------------------------------------- перетаскивание
// Зажали кнопку мыши на панели (в том числе на кнопке пресета) и повели — панель едет за курсором.
// Позицию считает мод по реальному курсору; сдвиг меньше 5 px — обычное нажатие.
let drag = null, swallowClick = false;
let downBtn = null, downAt = 0, lastActAt = 0, lastActBtn = null;
document.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    downBtn = e.target.closest('button'); downAt = Date.now();
    if (e.target.closest('.bar-tools') || (state && state.options.barLocked)) return;
    drag = { x: e.screenX, y: e.screenY, moving: false, id: e.pointerId };
});
document.addEventListener('pointermove', e => {
    // Нажатие (pointerdown) могло потеряться (см. ниже) — начинаем перетаскивание по зажатой кнопке мыши
    if (!drag && (e.buttons & 1) && !e.target.closest('.bar-tools') && !(state && state.options.barLocked))
        drag = { x: e.screenX, y: e.screenY, moving: false, id: e.pointerId };
    if (!drag) return;
    // Кнопку мыши отпустили вне окна и pointerup не пришёл — заканчиваем перетаскивание
    if (!e.buttons) { endDrag(); return; }
    if (!drag.moving) {
        if (Math.hypot(e.screenX - drag.x, e.screenY - drag.y) < 5) return;
        drag.moving = true;
        try { document.documentElement.setPointerCapture(drag.id); } catch (_) { /* */ }
        document.body.classList.add('dragging');
        send('dragStart');
    }
    send('dragMove');
});
function endDrag() {
    if (!drag) return;
    if (drag.moving) {
        send('dragEnd');
        swallowClick = true;
        setTimeout(() => { swallowClick = false; }, 50);
        try { document.documentElement.releasePointerCapture(drag.id); } catch (_) { /* */ }
    }
    drag = null;
    document.body.classList.remove('dragging');
}
// Нажатие кнопки срабатывает по отпусканию мыши (pointerup), а не по click.
// Окно без фокуса (focusable: false) в Windows после скрытия и показа иногда перестаёт получать
// нажатие мыши (нет pointerdown и click), а отпускание приходит — по нему и работаем.
document.addEventListener('pointerup', e => {
    const moved = !!(drag && drag.moving);
    endDrag();
    if (e.button !== 0 || moved) { downBtn = null; return; }
    const btn = e.target.closest('button');
    const orphan = !downBtn || Date.now() - downAt > 5000;
    const pressedOther = !orphan && downBtn !== btn;
    downBtn = null;
    if (!btn || !btn.__act || pressedOther) return;
    if (btn === lastActBtn && Date.now() - lastActAt < 300) return; // двойная доставка
    lastActBtn = btn; lastActAt = Date.now();
    if (orphan) dbgEvent('orphan pointerup: no pointerdown before it, acting anyway');
    btn.__act();
});
document.addEventListener('pointercancel', () => { endDrag(); downBtn = null; });
window.addEventListener('blur', endDrag);
// Обычный click не используем (см. выше), но гасим его, чтобы ничего не сработало дважды
document.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); swallowClick = false; }, true);

handlers.state = render;

// ---------------------------------------------------------------- отладка (/8 preset bardebug)
// Строка под кнопками: часы (идут каждую секунду, если страница жива), номер последнего состояния от мода,
// счётчики нажатий и последнее событие. События мыши и окна уходят в журнал мода (bar-debug.log).
const dbg = { on: false, seq: 0, stateAt: 0, down: 0, up: 0, click: 0, sent: 0, last: '-', lastAt: 0, ticks: 0, rafAt: 0, timer: null, queue: [] };
function dbgState(s) {
    dbg.seq = s.seq || 0; dbg.stateAt = Date.now();
    const on = !!(s.options && s.options.barDebug);
    if (on === dbg.on) { dbgPaint(); return; }
    dbg.on = on;
    $('dbg').classList.toggle('hidden', !on);
    clearInterval(dbg.timer);
    if (on) {
        dbg.timer = setInterval(() => { dbg.ticks++; dbgPaint(); dbgFlush(); }, 1000);
        dbgEvent(`debug on: ${navigator.userAgent.replace(/.*(Chrome\/[\d.]+).*(Electron\/[\d.]+).*/, '$1 $2')} dpr=${devicePixelRatio} ${innerWidth}x${innerHeight}`);
    }
    dbgPaint();
}
function dbgPaint() {
    if (!dbg.on) return;
    const t = new Date().toTimeString().slice(0, 8);
    $('dbg').textContent = `${t} #${dbg.seq} ↓${dbg.down} ↑${dbg.up} ✓${dbg.click} ${dbg.last}`;
    requestAnimationFrame(() => { dbg.rafAt = Date.now(); });
}
function dbgEvent(text) {
    dbg.last = text.split(' ')[0]; dbg.lastAt = Date.now();
    if (!dbg.on) return;
    dbg.queue.push(`${new Date().toTimeString().slice(0, 8)} ${text}`);
    if (dbg.queue.length > 50) dbg.queue.shift();
    dbgPaint();
}
function dbgFlush() {
    if (!dbg.queue.length) return;
    send('dbg', dbg.queue.join(' ; '));
    dbg.queue = [];
}
const targetName = t => (t && t.closest ? (t.closest('.cbtn') ? `button "${(t.closest('.cbtn').title || '').split(' · ')[0]}"` : t.closest('.bar-tools') ? `tools ${t.closest('button') ? t.closest('button').id : ''}` : t.id || t.tagName) : '?');
for (const ev of ['pointerdown', 'pointerup', 'click', 'pointercancel', 'lostpointercapture'])
    document.addEventListener(ev, e => {
        if (ev === 'pointerdown') dbg.down++;
        if (ev === 'pointerup') dbg.up++;
        if (ev === 'click') dbg.click++;
        dbgEvent(`${ev} ${targetName(e.target)} btn=${e.button} at ${e.clientX},${e.clientY}${drag ? ` drag=${drag.moving ? 'moving' : 'armed'}` : ''}${swallowClick ? ' SWALLOWED' : ''}`);
    }, true);
for (const ev of ['mouseenter', 'mouseleave']) document.documentElement.addEventListener(ev, () => dbgEvent(ev));
document.addEventListener('visibilitychange', () => dbgEvent(`visibility ${document.visibilityState}`));
window.addEventListener('focus', () => dbgEvent('window focus'));
window.addEventListener('blur', () => dbgEvent('window blur'));
window.addEventListener('resize', () => dbgEvent(`resize ${innerWidth}x${innerHeight}`));

// /8 preset bartest: самопроверка страницы
handlers.diag = () => {
    const ago = t => (t ? `${((Date.now() - t) / 1000).toFixed(1)}s` : 'never');
    const first = document.querySelector('#bar .cbtn');
    let hit = '-';
    if (first) {
        const r = first.getBoundingClientRect();
        const el2 = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        hit = el2 ? (first.contains(el2) ? 'button OK' : `COVERED by ${el2.id || el2.className || el2.tagName}`) : 'nothing (outside window?)';
    }
    const info = [
        `visibility=${document.visibilityState} hasFocus=${document.hasFocus()} hover=${document.body.classList.contains('hover')}`,
        `state #${state && state.seq} received ${ago(dbg.stateAt)} ago, busy=${state && state.busy} inCombat=${state && state.inCombat}`,
        `buttons=${document.querySelectorAll('#bar .cbtn').length} blocked=${document.querySelectorAll('#bar .cbtn.blocked').length} hit-test=${hit}`,
        `drag=${drag ? JSON.stringify(drag) : 'none'} swallowClick=${swallowClick} bodyClass="${document.body.className}"`,
        `events: down=${dbg.down} up=${dbg.up} click=${dbg.click} last=${dbg.last} ${ago(dbg.lastAt)} ago`,
        `window ${innerWidth}x${innerHeight} at ${screenX},${screenY} dpr=${devicePixelRatio}`,
        `raf ${ago(dbg.rafAt)} ago, ticks=${dbg.ticks}`
    ].join(' | ');
    send('diag', info);
};
// Сторож (lib/gui.js): отвечаем с кадра отрисовки — так мод видит, что окно живо и рисуется
handlers.ping = id => {
    let done = false;
    const reply = painted => { if (done) return; done = true; send('pong', id, painted, document.visibilityState); };
    requestAnimationFrame(() => reply(true));
    setTimeout(() => reply(false), 1500);
};
document.documentElement.addEventListener('mouseenter', () => document.body.classList.add('hover'));
document.documentElement.addEventListener('mouseleave', () => document.body.classList.remove('hover'));
$('b-manager').__act = () => send('openManager');
$('b-lock').__act = () => send('toggleLock');
$('b-close').__act = () => send('close');
send('ready');
