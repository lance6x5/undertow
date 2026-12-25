# Undertow

- **Genre**: salvage diving with a live air hose
- **Pitch**: Swim a drowned town on the end of an air hose, grab what glows, and ride the hose home before it kills you.
- **Target**: 60 FPS; logical resolution 1280x720, scaled to fit with crisp `devicePixelRatio`
- **Platforms**: desktop and mobile browsers; input: keyboard, mouse, touch
- **Stack**: zero-build HTML5, WebGL with Three.js from `vendor/three/`, vanilla JavaScript modules, CSS
- **Deploy target**: GitHub Pages, https://lance6x5.github.io/undertow/. The `public` branch is a clean copy without `production/`; it is pushed to `main` of `lance6x5/undertow`. Never push `main` itself

## Run

From this folder:

```powershell
python -m http.server 8000 --protocol HTTP/1.1
```

Then open http://localhost:8000. Opening `index.html` from disk does not work:
browsers block JavaScript modules on `file://`.

## Folder Map

| Path | Holds |
|---|---|
| `index.html` | Page shell; relative paths (`./`) only |
| `styles/` | CSS for menus and HUD |
| `src/main.js` | Boot and the fixed-timestep loop |
| `src/sim/` | Rules and state; no DOM, canvas or audio |
| `src/render/` | 3D scene, materials, camera, particles, screen shake |
| `src/audio/` | Web Audio synthesis and mixing |
| `src/input/` | Keyboard, mouse, touch and gamepad, turned into actions |
| `src/save.js` | Money, hose, furthest dive and settings in localStorage |
| `src/ui/` | Title, pause, settings, game over, HUD |
| `data/` | Tuning values; none hardcoded in `src/` |
| `vendor/three/` | Three.js, pinned version, with its MIT license; never edited |
| `assets/` | Photo-scanned models and surfaces, and fonts; sources and licenses in `CREDITS.md` |
| `tests/run_rules.py` | Rule tests, run in a browser because Node is not installed; also prints how scripted divers fare |
| `tests/smoke.py` | Playwright: start, play, pause, retry |
| `tests/browsers.py` | Playwright: every dive in `firefox` or `webkit` |
| `production/qa/evidence/` | Screenshots kept from QA runs |
| `docs/` | GDD, art direction, audio spec, roadmap |

Create each folder when it is first needed.

## Rules

- This folder is its own Git repo. Commit and push from here, never from the hub.
- The hub's `CLAUDE.md` holds quality gates A-D. `docs/ROADMAP.md` tracks them.
- No gameplay code before `docs/GDD.md` is approved; no rendering code before
  `docs/ART_DIRECTION.md` is approved.
- Durable facts go here. Task state goes in `.claude/handoff.md` (under 35 lines).
