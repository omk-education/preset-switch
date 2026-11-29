# Preset Switch

[Русский](README.md) | **English**

[![checks](https://github.com/omk-education/preset-switch/actions/workflows/manifest.yml/badge.svg)](https://github.com/omk-education/preset-switch/actions/workflows/manifest.yml) [![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![Button bar over the game](docs/screenshots/bar-in-game.png)

A preset manager for [TERA Toolbox](https://github.com/tera-private-toolbox/tera-toolbox) (patch 100.02, Asura). A preset is a snapshot of everything that defines your character's role: gear, costumes, servant, card preset, talent page, glyphs and skill advancement options. One click, a hotkey or a chat command switches all of it at once.

The mod started as a "tank ⇄ DPS" switcher, but you can have as many presets as you like: PvP, farming, fishing, a setup for a specific boss.

## Features

- **Seven preset parts**, each can be turned off: gear, costumes, servant, card preset, talents, glyphs, skill advancement.
- **Button bar over the game**: just the preset icons; it does not steal focus from the game, hides on the character selection screen and, optionally, while the game is inactive.
- **Hotkeys** per preset, working even when the windows are minimized.
- **Character or shared presets**: a shared preset appears on every character, while each character keeps its own content.
- **Servant summon** from the active preset on login.
- **Preset copying** to make a variant quickly ("dd" → "dd-boss").
- **Backup and transfer**: all presets in one file for another computer, sharing single presets.
- **Manager window** with preset cards: what matches the current state, what differs, what is turned off.
- **Customizable look**: size, colors, background, border, glow, shadow, custom SVG icons, five themes, Russian and English interface.
- **Reliability**: the mod watches the bar window and recreates it if it freezes; there is a debug log.
- **Auto-update** through the standard Toolbox mechanism.

## Screenshots

| Presets | Preset editor | Button look |
|---|---|---|
| ![Presets](docs/screenshots/manager-presets-en.png) | ![Preset editor](docs/screenshots/preset-editor-en.png) | ![Button look](docs/screenshots/button-look-en.png) |

## Installation

**Option 1. One file (recommended).**

1. Create the folder `TeraToolbox/mods/preset-switch/`.
2. Put only [`module.json`](https://raw.githubusercontent.com/omk-education/preset-switch/main/module.json) into it (right-click the link → "Save as").
3. Start Toolbox. It detects the new mod and downloads the rest.

**Option 2. Manually.** Download the repository (Code → Download ZIP) and copy its contents to `TeraToolbox/mods/preset-switch/`.

The mod windows work only in **TeraToolbox.exe** (with the GUI). The console version keeps the chat commands.

## Updating

On every start Toolbox compares the mod files with `manifest.json` in this repository and downloads what changed. Auto-update is toggled next to the mod on the "Installed mods" tab. Presets and settings live in `config.json`, which updates never touch. The current version is shown at the bottom of the manager window's side menu.

## Quick start

1. Log in to a character. The button bar appears; ⚙ on the bar or `/8 preset gui` opens the manager window.
2. Set up your first preset in game: put on gear and costumes, summon a servant, pick a card preset, talent page, glyphs and skill advancement options.
   **Click the talent page and skill advancement options now**, even if they are already selected: the mod learns the packets the client sends (see "How it works").
3. In the manager window type a name (for example, `tank`) and press **"+ Save current"**. Or in chat: `/8 preset save tank`.
4. Set up and save the second preset the same way (for example, `dd`).
5. Click the preset button on the bar or in the manager window, or type `/8 dd`.

If a preset card says "Needs learning: …", switch that thing manually in game once.

## What a preset contains

| Part | What is saved | How it is switched |
|---|---|---|
| Gear | weapon, armor, accessories, belt, brooch, relic | one `C_CHANGE_EQUIP_PRESET` packet, like the client's equipment preset. If an item is not in the bag (left in the bank), the mod says so |
| Costumes | head, face, weapon skin, costume, back, footprints | the same packet, separately from gear |
| Servant | the summoned pet or partner | `C_REQUEST_SPAWN_SERVANT` if it is not out yet |
| Cards | the card preset number | `C_CHANGE_CARD_PRESET`: the preset is switched, cards inside presets are not changed |
| Talents | talent page 1–5 | `C_LOAD_EP_PAGE` (learned packet) |
| Glyphs | the list of enabled glyphs | `C_CREST_APPLY_LIST`; whatever the server did not apply is fixed one by one |
| Skill advancement | skill advancement options | `C_RQ_SKILL_POLISHING_CHANGE_OPTION` (learned packet) |

The mod changes only what differs from the current state, and never touches a part that is turned off. Turn a part off in the preset editor ("What to switch"), by clicking its chip on the preset card, or with `/8 preset part tank equip off`.

## Manager window

The menu on the left holds **"Presets"** and the settings sections. In a narrow window only its icons remain.

**Presets.**
- At the top: which preset is active and what is in game right now, plus warnings: combat, an open interaction window, a hotkey taken by another program.
- Below: the name field and "+ Save current" to create a preset from the current state.
- A preset card: the big icon activates the preset; chips show the parts (✓ matches the game, ✗ differs, struck out — not switched), clicking a chip turns the part on or off; the name or ✎ opens the editor.

**Preset editor.** Sections in order of importance:
- **What to switch**: the preset parts and "Overwrite with current" (store what is in game now; part selection, icon and hotkey are kept).
- **Button**: whether the preset is shown on the bar, and its hotkey.
- **Icon**: over 40 built-in icons in four groups plus your own SVGs; color.
- **Who uses it**: this character or shared.
- At the bottom, always visible: ↑ ↓ (order in the list and on the bar), "Copy", "To file", "Delete" and "Done".

**Character or shared preset.**
- **This character** (default): the preset and its button exist only on this character.
- **Shared**: the button is shown on every character. Name, icon, color, hotkey, bar visibility and part selection are common, while each character saves its own content. Until the preset is saved for a character, its bar button is dimmed and the card offers "Save for this character".
- A shared preset can be switched back to "This character": it becomes a separate preset on every character that had it saved. Nothing is lost.

## Copying, backup and transfer

**Copy** (preset editor or `/8 preset copy dd dd-boss`) creates a copy next to the original preset: all content, icon, color and part selection, but not the hotkey. Without a new name the copy is called `dd-2`. The editor opens on the copy right away: change what you need, for example equip another weapon and press "Overwrite with current".

**Backup** ("Data" → "Save a backup" or `/8 preset backup`) is one file with all presets of all characters, shared presets, custom icons and learned packets. To move your presets to another computer, save a backup and load it there.

**Share a preset**: preset editor → "To file" (or `/8 preset export tank`). The file contains the current character's preset and its custom icon, but not the hotkey.

**Load** ("From file…" on the "Presets" page, "Data" → "Load…" or `/8 preset import file_name`):
- Existing presets are never changed or deleted. If a name is taken, the loaded preset gets a `-2`, `-3`… suffix.
- A backup is spread over the characters as it was. Only missing learned packets are added; a hotkey already used by another preset is not imported.
- A single preset goes to the current character. If the file was made on another character, gear, costumes and servant are not imported (they are tied to the owner's items): save yours with "Overwrite with current". If the preset was made for another class, glyphs and skill advancement are not imported either.
- The file is validated: unknown and invalid fields are dropped, unsafe SVG icons are not loaded.

The manager window saves and opens files through the usual file dialog ("Documents" by default). Chat commands write and read files in the mod's `backups` folder; `import` also accepts a full path.

## Button bar

- Clicking a button activates the preset. The active preset has a highlighted border and glow.
- Hovering shows 🔒 (lock), ⚙ (manager window) and × (hide the bar; bring it back with ▭▭▭ in the manager window or `/8 preset bar`).
- Dragging: hold the mouse button on the bar and move. A locked bar does not move.
- The bar is shown only on a character. With "Hide when the game is inactive" it disappears while you are in another window.
- The mod watches the bar window: if it stops responding or painting, it is recreated automatically (the Toolbox window shows `bar window …: recreating it`).

## Settings

| Section | What you can set |
|---|---|
| Button bar | show on login, always on top, keep the game focused, hide when the game is inactive, lock, transparent bar, opacity and idle opacity |
| Button look | size, icon padding, glow, icon shadow, corner radius, labels, row or column; for a normal button: icon color, background (on/off, color, opacity), border (on/off, color, width); the same set separately for the active preset (for example, bare normal buttons and the active one on a tile). A live bar preview is on the page |
| Interface | open on login, always on top, scale, theme (TERA, Graphite, Crimson, Emerald, Light), language |
| Switching | block in combat, behavior with an open interaction window, delay between packets, servant summon on login, hotkeys |
| Notifications | how long to show the result, copy it to chat, confirm delete and overwrite |
| Data | backup and loading from a file, forget learned packets, reset window positions, bar debugging, glyph set help |

## Hotkeys and custom icons

**Hotkeys** are set in the preset editor. They work globally, even when the windows are minimized or closed (while Toolbox is running), and are taken from every program including the game, so pick a free combination: `Ctrl+Alt+1`, `F9`. Single letters without Ctrl, Alt or Shift are not allowed.

**Custom icons (SVG)**: preset editor → "Icon" → "Custom" tab → "+" or drop .svg files onto the editor. Up to 150 KB per file and 60 icons, stored in `config.json`. Single-color icons take the preset color, multi-color ones keep their colors. Anything that could run code or load something is stripped from the file. Lots of free game icons are on [game-icons.net](https://game-icons.net) (CC BY 3.0).

## Chat commands

| Command | Action |
|---|---|
| `/8 <preset name>` | activate a preset: every preset is its own command (`/8 tank`, `/8 fishing`), case does not matter. If the name clashes with another mod's command, use `/8 preset <name>`. Short commands from `shortcuts` (`tank` and `dd` by default) work too |
| `/8 preset <name>` | activate any preset (`пресет`, and the old `build` and `билд`, work instead of `preset`) |
| `/8 preset save <name>` | save the current state as a preset (for a shared preset: this character's content) |
| `/8 preset list` | list presets (shared ones are marked `*`) |
| `/8 preset show <name>` | preset contents and what matches the current state |
| `/8 preset copy <name> [new name]` | copy a preset |
| `/8 preset del <name>` | delete a preset |
| `/8 preset part <name> <part> on/off` | turn a part on or off: `equip`, `costume`, `servant`, `cards`, `talents`, `crests`, `polish` |
| `/8 preset backup` | back up all presets to the mod's `backups` folder |
| `/8 preset export <name>` | export a preset to the `backups` folder |
| `/8 preset import <file>` | load a file from the `backups` folder or by full path |
| `/8 preset status` | current state and learned packets |
| `/8 preset gui` | manager window |
| `/8 preset bar` | show or hide the button bar |
| `/8 preset lock` | lock or unlock the bar |
| `/8 preset lang ru` / `en` | interface and message language |
| `/8 preset on` / `off` | enable or disable the mod |
| `/8 preset debug` | packet log (to chat and the Toolbox log) |
| `/8 preset bardebug` | button bar debug log |
| `/8 preset bartest` | check the button bar |
| `/8 preset barreset` | recreate the button bar |
| `/8 preset forget` | forget learned packets |

## How it works and game specifics

**Learned packets.** The talent and skill advancement packets are not described in tera-data. The mod saves the packet the client sends when you switch the page or option yourself, and later sends the same one. Toolbox recalculates the integrity hash. Learned packets are shared by all characters.

**Glyphs and glyph sets 1–5.** Only the client knows the set number. The server receives just the list of glyphs, so the new list is written into the currently selected set. Keep a spare set selected (for example, 5). If you prefer to switch glyphs yourself, turn the "Glyphs" part off.

**Foreign glyphs and advancements.** If most of a preset's glyphs are unknown to the character (a preset from another character or class), the mod leaves glyphs alone and says so in the report: otherwise it would turn the character's own glyphs off. Skill advancement options the character does not have are skipped too.

**Open interaction windows** (NPC, bank, trade, crafting). The server does not change the whole glyph set at once while one is open. What to do is set in "Switching" → "If an interaction window is open": one by one (default, slower), leave glyphs alone, or cancel the switch.

**Servant.** Summon the servant before saving the preset. On login the mod summons the servant of the last active preset unless another mod (for example, auto-pet) already did. To keep the mods from fighting, leave login summon on in only one of them.

**Changing channels.** On the server this is a new connection: Toolbox starts the mod again, and the new copy takes over the windows and hotkeys of the old one.

## Troubleshooting

**A preset part does not switch.** Type `/8 preset debug`, switch that thing manually in game and send the lines from the Toolbox log.

**The button bar does not react.** Turn on its log: `/8 preset bardebug` or "Data" → "Bar debug log". Events go to `bar-debug.log` in the mod folder, and the bar shows a line with a clock and click counters:
- the clock stops: the bar page itself is frozen;
- the clock ticks but clicks are not counted: the mouse does not reach the bar;
- clicks are counted but the preset does not switch: the link to the mod is broken.

When it happens, type `/8 preset bartest` and send `bar-debug.log`. `/8 preset barreset` recreates the bar. Turn the log off with `/8 preset bardebug off`.

A known Windows quirk: after the bar has been hidden and shown again, a non-focusable window may stop receiving mouse-button presses (only the release arrives). That is why bar buttons act on mouse release. Such clicks appear in the log as `orphan pointerup`.

## Use at your own risk

Like other TERA Toolbox mods, this mod sends game packets to the server on behalf of the client: the same ones the client sends when you switch gear, glyphs, talents and the rest yourself. It is not reviewed or endorsed by the game developers or the server staff. Use it at your own risk and within your server's rules.

## For developers

- `manifest.json` holds the SHA-256 of every mod file. GitHub Actions rebuilds it on every push to `main`; manually: `node tools/manifest.js` (`--check` to verify). Bump `version` in `module.json` with every change.
- Translations live in `ui/i18n.js`: the key is the Russian string, a new language is added to `LANGUAGES` and `DICT`. `node tools/i18n-check.js` checks that every string is translated.
- Tests: `tests/harness.js` runs the mod with the real dispatch and tera-data from TERA Toolbox, a fake server and fake windows. It needs a Toolbox checkout next to the repository (`git clone --depth 1 https://github.com/tera-private-toolbox/tera-toolbox ../tera-toolbox`) or a path in `TOOLBOX_DIR`; run `node tests/harness.js`. GitHub Actions runs the tests on every push and does not update `manifest.json` if they fail.
- Before a release: the [in-game checklist](docs/release-checklist.md) (Russian). Change history: [CHANGELOG.md](CHANGELOG.md).
- `config.json`: the only thing worth editing by hand is `shortcuts` (short chat commands). Character presets are stored in `characters`, shared presets in `shared` (per-character content in `perChar`).

## License

[MIT](LICENSE). Bugs and ideas go to [Issues](https://github.com/omk-education/preset-switch/issues).
