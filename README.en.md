<div align="center">
  <img src="docs/assets/ume-icon.png" width="96" alt="UME logo">
  <h1>UME — Universal Map Editor</h1>
  <p>A 2D map editor for your games. Draw on a grid, save the project, and export JSON.</p>
  <a href="https://github.com/k1nderground/UME/releases/tag/v1.0.1"><img src="docs/assets/tag-download.svg" alt="Download UME"></a>
  <a href="https://k1nderground.github.io/UME/en.html"><img src="docs/assets/tag-website.svg" alt="Project website"></a>
  <a href="https://t.me/cardboardrockets"><img src="docs/assets/tag-community.svg" alt="Cardboard Rockets community"></a>
  <p><strong>v1.0.1</strong> · Windows x64 · macOS ARM64 · <a href="LICENSE">MIT</a></p>
  <p><a href="README.md">Русский</a> · <strong>English</strong></p>
</div>

![The UME workspace: type palette, grid canvas, and object inspector.](docs/assets/workspace.png)

*The UME workspace: type palette, grid canvas, and object inspector.*

## Download

| Platform | File | Purpose |
|---|---|---|
| Windows x64 | [UME-Setup-1.0.1.exe](https://github.com/k1nderground/UME/releases/download/v1.0.1/UME-Setup-1.0.1.exe) | NSIS installer |
| Windows x64 | [UME-Portable-1.0.1.exe](https://github.com/k1nderground/UME/releases/download/v1.0.1/UME-Portable-1.0.1.exe) | Run without installation |
| macOS Apple Silicon | [UME-1.0.1-macos-arm64.dmg](https://github.com/k1nderground/UME/releases/download/v1.0.1/UME-1.0.1-macos-arm64.dmg) | Drag the app into Applications |

Windows builds are unsigned; the macOS build is not Apple-notarized. Verify the origin and checksums from the [release](https://github.com/k1nderground/UME/releases/tag/v1.0.1); do not disable OS security protections.

## Quick start

1. Launch UME and create a map or open the [examples](examples) folder from File.
2. Pick a type on the left and drag on the grid. Click an object to inspect its properties. Move or resize with handles or shortcuts.
3. Save your `.ume` project; a matching game `.json` appears beside it. Export separately to choose a different path.

## Features

| Area | Available tools |
|---|---|
| Workspace | Side and top views, infinite grid, zoom and camera panning |
| Geometry | Variable sized rectangles, fractional and negative coordinates, overlapping objects and layer order |
| Types | Walls, floors, ceilings, doors, passages, chests, enemies, traps, destructibles, decorations; custom types, colors and patterns |
| Inspector | Size, position, type, custom color and rendering order |
| Projects | Switch files in a folder, independent change history, prompt to save before closing |
| Interface | Russian/English, light/dark theme, configurable keyboard shortcuts |

UME works locally after installation. It is a map editor, not a game engine: type semantics, collisions, rendering and behavior are implemented in your game.

![The Orchard Keep top-down example open in the real UME. A side-view example is also bundled.](docs/assets/top-down.png)

*The Orchard Keep top-down example open in the real UME. A side-view example is also bundled.*

## Keyboard shortcuts

On macOS, Ctrl-based command shortcuts use Cmd. All listed keyboard commands can be customized.

| Input | Action |
|---|---|
| 1–9, 0 / V | Type / select object |
| Wheel / middle button or LMB + RMB | Zoom / pan camera |
| Home / F | Origin / frame |
| Ctrl/⌘ + LMB / Alt + LMB | Create on top / cycle layers |
| G / S, then X or Y | Move / scale constrained to an axis |
| Shift / Enter / Escape | Unsnap / confirm / cancel |
| RMB / Delete | Delete object |
| Ctrl/⌘ + Z / Ctrl/⌘ + Shift + Z | Undo / redo |
| Ctrl/⌘ + C, V, D | Copy, paste, duplicate |
| Ctrl/⌘ + N, O / Ctrl/⌘ + Shift + O | New, open / open folder |
| Ctrl/⌘ + S / Ctrl/⌘ + Shift + S / Ctrl/⌘ + E | Save / save as / export |
| Ctrl/⌘ + , | Settings |

## Data formats

| File | Contents | Documentation |
|---|---|---|
| `.ume` | Editor state, types and geometry | [UME_PROJECT v1](docs/UME_PROJECT_FORMAT.md) |
| `.json` | Geometry, used types, layer order and bounds | [UME_MAP v1](docs/JSON_FORMAT.md) |

X points right and Y up, with one grid cell equal to one world unit. A rectangle's position is its bottom-left corner. Sizes and coordinates can be fractional. `type` holds a stable identifier and `zIndex` controls draw order. Types represent semantics, not game logic. The [JSON specification](docs/JSON_FORMAT.md#threejs) includes a Three.js example. The full format documents are currently in Russian; their JSON examples are language-neutral.

> Saving replaces each file independently. If writing the JSON fails, retry saving.

## Development

Stack: Electron, React, TypeScript, Vite, PixiJS, Zustand, i18next, Lucide and Electron Builder. Development used Node.js 24 and npm 11.

```sh
npm ci
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run typecheck` / `npm run lint` | Typecheck and source analysis |
| `npm run test` | Model, operations and example tests |
| `npm run build` | Build the app |
| `npm run test:electron` | Electron test scenarios |
| `npm run dist` | Windows x64 packaging (master branch) |

The [`macos`](https://github.com/k1nderground/UME/tree/macos) branch contains the macOS adaptation. Dependency installation and first build may require a network connection. User preferences are stored separately in Electron's userData directory.

## Community and license

- [Project site](https://k1nderground.github.io/UME/en.html) and [release page](https://github.com/k1nderground/UME/releases/tag/v1.0.1).
- [Report an issue](https://github.com/k1nderground/UME/issues): include the version, OS, and reproduction steps. Please do not attach private maps or user preferences.
- [Cardboard Rockets community on Telegram](https://t.me/cardboardrockets).
- Released under the [MIT license](LICENSE).
