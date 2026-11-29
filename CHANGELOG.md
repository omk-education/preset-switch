# История изменений / Changelog

Формат: новые версии сверху. Номер версии — в `module.json`, текущая версия показана внизу бокового меню окна управления.

## 5.0.1 — первый публичный релиз / first public release

**Русский**

Preset Switch — менеджер пресетов для TERA Toolbox (patch 100.02, Asura).

- Пресет из семи частей, любую можно отключить: экипировка, костюмы, помощник, набор карт, страница талантов, символы, улучшения умений. Мод меняет только то, что отличается.
- Панель кнопок поверх игры: не забирает фокус, прячется на экране выбора персонажа и, по желанию, когда игра неактивна; закрепление, прозрачность, сторож, который пересоздаёт зависшее окно.
- Окно управления с боковым меню: карточки пресетов с отметками совпадения, редактор, настройки по разделам.
- Горячие клавиши, пресеты для персонажа и общие, вызов помощника при входе в игру.
- Копирование пресета, резервная копия всех пресетов, выгрузка и загрузка отдельных пресетов.
- Настраиваемый вид кнопок (цвета, фон, рамка, свечение, тень, отступ, скругление) — отдельно для обычной кнопки и включённого пресета, свои SVG-иконки, пять тем, русский и английский интерфейс.
- Команды чата `/8 preset …` (также `пресет`, `build`, `билд`); каждый пресет — своя команда (`/8 танк`), имена без учёта регистра.
- Защита при применении пресета другого персонажа или класса: его символы и улучшения не выключают собственные.
- Отладка: лог пакетов, журнал панели кнопок, самопроверка панели.
- Автообновление через Toolbox, проверки и тесты в GitHub Actions.

**English**

Preset Switch is a preset manager for TERA Toolbox (patch 100.02, Asura).

- Seven-part presets, each part can be turned off: gear, costumes, servant, card preset, talent page, glyphs, skill advancement. The mod changes only what differs.
- Button bar over the game: keeps the game focused, hides on character selection and, optionally, while the game is inactive; lock, transparency, a watchdog that recreates a frozen window.
- Manager window with a side menu: preset cards with match marks, an editor, settings by section.
- Hotkeys, character and shared presets, servant summon on login.
- Preset copying, full backup, export and import of single presets.
- Customizable buttons (colors, background, border, glow, shadow, padding, radius), separately for normal buttons and the active preset, custom SVG icons, five themes, Russian and English interface.
- Chat commands `/8 preset …` (also `пресет`, `build`, `билд`); every preset is its own command (`/8 tank`), names are case-insensitive.
- Protection when applying a preset from another character or class: its glyphs and advancements do not turn off the character's own.
- Debugging: packet log, button bar log, bar self-check.
- Auto-update through Toolbox, checks and tests in GitHub Actions.

До этой версии мод разрабатывался под названием Build Switcher и не распространялся. Файлы резервных копий Build Switcher загружаются.
Before this version the mod was developed as Build Switcher and was not distributed. Build Switcher backup files can be loaded.
