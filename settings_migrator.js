'use strict';

const DefaultSettings = {
    enabled: true,

    // Язык интерфейса и сообщений: 'ru' (базовый) или 'en'
    language: 'ru',

    // Пауза между отправкой пакетов, мс (не ставьте меньше 200)
    delay: 400,

    // Запрет переключения в бою
    blockInCombat: true,

    // Действие, если открыто окно взаимодействия (NPC, банк, торговля…), а символы нужно сменить:
    //   'single' — ставить символы по одному (сервер так разрешает), 'skip' — не трогать символы, 'abort' — не переключать пресет
    crestsWhenBusy: 'single',

    // Вызывать помощника активного пресета при входе в игру
    summonOnLogin: true,

    // Глобальные горячие клавиши пресетов (только TeraToolbox.exe)
    hotkeysEnabled: true,

    // Дублировать результат переключения из окна в чат
    chatReports: false,

    // Окна мода (только TeraToolbox.exe)
    gui: {
        // панель кнопок поверх игры
        barOnLogin: true,     // показывать при входе в игру
        barOnTop: true,       // поверх всех окон (игра — «Окно» или «Окно без рамки»)
        barNoFocus: true,     // не забирать фокус у игры при нажатии
        barLocked: false,     // закрепить панель: перетаскивание отключено
        hideUnfocused: false, // прятать панель, когда окно игры неактивно
        opacity: 100,         // непрозрачность, %
        idleOpacity: 100,     // непрозрачность, когда курсор не над панелью, %
        iconSize: 56,         // размер кнопок, px
        labels: true,         // подписи под кнопками
        layout: 'row',        // 'row' — в строку, 'column' — в столбец
        buttonBg: true,       // фон (плитка) под иконками
        buttonBgColor: '',    // цвет фона кнопок: '' — по теме, иначе #rrggbb
        buttonBgOpacity: 100, // непрозрачность фона кнопок, %
        buttonBorder: true,   // рамка кнопок
        borderColor: '',      // цвет рамки ('' — по теме)
        borderWidth: 1,       // толщина рамки, px
        radius: 10,           // скругление углов, px
        iconPadding: -1,
        iconShadow: true,     // тень под иконкой
        normalGlow: 'hover',  // свечение обычных кнопок: 'off' | 'hover' (при наведении) | 'always'
        glowColor: '',        // цвет свечения обычных кнопок ('' — цвет темы)
        activeGlow: true,     // свечение включённого пресета
        activeGlowColor: '',  // цвет свечения включённого пресета ('' — золотой цвет темы)
        barDebug: false,      // отладка панели: журнал bar-debug.log и строка состояния на панели      // отступ иконки от края кнопки, px (-1 — авто)
        iconColor: '',        // цвет иконок ('' — цвет пресета)
        activeIconColor: '',  // включённый пресет: цвет иконки ('' — как у обычной)
        activeBgColor: '',    // включённый пресет: цвет фона ('' — как у обычной)
        activeBorderColor: '', // включённый пресет: рамка и свечение ('' — золотой цвет темы)
        activeButtonBg: true,       // включённый пресет: фон (настраивается отдельно от обычной кнопки)
        activeBgOpacity: 100,       // включённый пресет: непрозрачность фона, %
        activeButtonBorder: true,   // включённый пресет: рамка
        activeBorderWidth: 1,       // включённый пресет: толщина рамки, px
        transparentBg: false, // прозрачная панель: над игрой видны только кнопки
        barPosition: null,    // [x, y] — запоминается автоматически
        // окно управления
        managerOnLogin: false,
        managerOnTop: false,
        position: null,
        size: null,
        // общее
        zoom: 100,            // масштаб интерфейса, %
        theme: 'tera',        // tera | graphite | crimson | emerald | light
        toastSeconds: 8,      // сколько секунд показывать результат (0 — не скрывать)
        confirmDelete: true   // подтверждать удаление и перезапись
    },

    // Выученные пакеты (заполняются автоматически, руками не трогать)
    learned: {
        epPages: {},        // номер страницы талантов -> { off, hex }
        epTemplate: null,   // { off, hex, delta } — шаблон, если пакет = uint32 номер страницы
        polish: {},         // id опции улучшения -> { off, hex }
        polishTemplate: null, // { off, hex, idOff, groupOff, group }
        polishListRequest: null // { off, hex } — запрос списка улучшений
    },

    // Свои иконки: id -> { name, svg, tint } (tint — перекрашивать в цвет пресета)
    customIcons: {},

    // Сохранённые пресеты по персонажам
    characters: {},

    // Общие пресеты: общие поля + perChar[персонаж] — содержимое каждого персонажа
    shared: { builds: {} }
};

const clone = o => JSON.parse(JSON.stringify(o));

/*
 * Toolbox вызывает миграцию, когда номер настроек в config.json не совпадает с settingsVersion в module.json.
 * Правило одно: сохранённые значения кладутся поверх значений по умолчанию. Известные ключи переносятся,
 * неизвестные (от старых версий) отбрасываются, недостающие получают значения по умолчанию.
 * Пресеты, свои иконки и выученные пакеты переносятся целиком.
 */
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function overlay(defaults, saved) {
    const out = clone(defaults);
    if (!plain(saved)) return out;
    for (const key of Object.keys(defaults)) {
        if (!(key in saved)) continue;
        const d = defaults[key], v = saved[key];
        if (plain(d) && Object.keys(d).length && !['characters', 'customIcons'].includes(key)) out[key] = overlay(d, v);
        else if (d === null || typeof v === typeof d || (Array.isArray(d) && Array.isArray(v))) out[key] = clone(v);
    }
    return out;
}

// Версия 2: вид включённого пресета стал независимым от обычной кнопки. Прежние значения «как у обычной»
// ('same', -1, 0, пустой цвет) заменяются тем, что было у обычной кнопки, — внешний вид не меняется.
function toV2(g) {
    if (!plain(g)) return;
    const bg = g.buttonBg !== false, bd = bg && g.buttonBorder !== false;
    const tri = (v, same) => (v === 'on' ? true : v === 'off' ? false : typeof v === 'boolean' ? v : same);
    g.activeButtonBg = tri(g.activeButtonBg, bg);
    g.activeButtonBorder = tri(g.activeButtonBorder, bd);
    if (!(g.activeBgOpacity >= 0)) g.activeBgOpacity = g.buttonBgOpacity === undefined ? 100 : g.buttonBgOpacity;
    if (!(g.activeBorderWidth >= 1)) g.activeBorderWidth = g.borderWidth || 1;
    if (!g.activeBgColor) g.activeBgColor = g.buttonBgColor || '';
    if (!g.activeIconColor) g.activeIconColor = g.iconColor || '';
}

// Версия 3: рамка обычной кнопки не зависит от фона; свечение и его цвет — отдельно у обычных кнопок
// и у включённого пресета (раньше один переключатель и общий цвет с рамкой).
function toV3(g) {
    if (!plain(g)) return;
    if (g.buttonBg === false) g.buttonBorder = false; // раньше без фона рамки не было — вид не меняется
    if (g.normalGlow === undefined) g.normalGlow = g.glow === false ? 'off' : 'hover';
    if (g.activeGlow === undefined) g.activeGlow = g.glow !== false;
    if (g.activeGlowColor === undefined) g.activeGlowColor = g.activeBorderColor || '';
    delete g.glow;
}

module.exports = function MigrateSettings(from_ver, to_ver, settings) {
    if (from_ver === undefined || from_ver === null)
        return overlay(DefaultSettings, settings || {});
    if (from_ver === to_ver)
        return settings;
    if (from_ver < 2 && settings) toV2(settings.gui);
    if (from_ver < 3 && settings) toV3(settings.gui);
    const result = overlay(DefaultSettings, settings);
    // Пресеты и иконки — как есть (их проверяют мод и окно при использовании)
    if (plain(settings && settings.characters)) result.characters = clone(settings.characters);
    if (plain(settings && settings.customIcons)) result.customIcons = clone(settings.customIcons);
    if (plain(settings && settings.shared) && plain(settings.shared.builds)) result.shared = { builds: clone(settings.shared.builds) };
    return result;
};
