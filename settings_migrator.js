'use strict';

const DefaultSettings = {
    enabled: true,

    // Язык интерфейса и сообщений: 'ru' (базовый) или 'en'
    language: 'ru',

    // Пауза между отправкой пакетов, мс (не ставьте меньше 200)
    delay: 400,

    // Запрет переключения в бою
    blockInCombat: true,

    // Дополнительные короткие команды: /8 tank, /8 dd  ->  /8 build tank, /8 build dd
    shortcuts: ['tank', 'dd'],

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
        glow: true,           // свечение включённого пресета и кнопки под курсором
        barDebug: false,      // отладка панели: журнал bar-debug.log и строка состояния на панели      // отступ иконки от края кнопки, px (-1 — авто)
        iconColor: '',        // цвет иконок ('' — цвет пресета)
        activeIconColor: '',  // включённый пресет: цвет иконки ('' — как у обычной)
        activeBgColor: '',    // включённый пресет: цвет фона ('' — как у обычной)
        activeBorderColor: '', // включённый пресет: рамка и свечение ('' — золотой цвет темы)
        activeButtonBg: 'same',     // включённый пресет: фон 'same' (как у обычной) | 'on' | 'off'
        activeBgOpacity: -1,        // включённый пресет: непрозрачность фона, % (-1 — как у обычной)
        activeButtonBorder: 'same', // включённый пресет: рамка 'same' | 'on' | 'off'
        activeBorderWidth: 0,       // включённый пресет: толщина рамки, px (0 — как у обычной)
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

module.exports = function MigrateSettings(from_ver, to_ver, settings) {
    if (from_ver === undefined || from_ver === null)
        return overlay(DefaultSettings, settings || {});
    if (from_ver === to_ver)
        return settings;
    const result = overlay(DefaultSettings, settings);
    // Пресеты и иконки — как есть (их проверяют мод и окно при использовании)
    if (plain(settings && settings.characters)) result.characters = clone(settings.characters);
    if (plain(settings && settings.customIcons)) result.customIcons = clone(settings.customIcons);
    if (plain(settings && settings.shared) && plain(settings.shared.builds)) result.shared = { builds: clone(settings.shared.builds) };
    return result;
};
