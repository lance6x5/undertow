# Undertow: Roadmap

**Current phase**: 5

Finish a phase before starting the next. Gates A-D are defined in the hub's
`CLAUDE.md`. Only the user ticks an **Approved** line, by saying so in chat.

## 1. Pre-Production

- [x] `docs/GDD.md` complete, with no `[...]` left (Gate A)
- [x] `docs/ART_DIRECTION.md` complete, with no `[...]` left (Gate B)
- [x] `docs/AUDIO_SPEC.md` complete, with no `[...]` left
- [x] **Approved** on 2026-12-24

## 2. Graybox Core Loop

- [x] Core loop playable from start to loss to retry, with plain shapes. Rebuilt after the first playtest with real art, sound and new rules
- [ ] Controls feel immediate; buffer and hitbox values tuned by play (Gate A). Tuned with scripted divers; the user found the game fun but gave no separate verdict on the controls
- [x] Fixed timestep or clamped `dt`; simulation separate from rendering, audio and input (Gate D)
- [x] `tests/smoke.py` passes: start, play, pause, retry
- [x] It is fun. First playtest: not yet. Pace, danger, controls and looks reworked. Second playtest: not yet, the graphics looked dated. All three dives rebuilt with photo scans; the user approved the look of dive 1. Sound rebuilt. Third playtest: yes, it is fun
- [x] **Approved** on 2026-12-25

## 3. Vertical Slice

- [x] One complete level or mode with final art, juice and SFX: dive 1, The harbor road
- [x] No graybox shapes left in it (Gate B). The falling wall's plain blocks are now chipped stone
- [x] Title, pause, settings and game over in the game's visual style (Gate C)
- [x] Every item in the juice checklist present; reduced motion works (Gate C)
- [x] Smoke test passes; desktop and narrow screenshots inspected (Gate D)
- [x] **Approved** on 2026-12-25

## 4. Full Content & Balancing

- [x] All levels, modes or stages in the GDD built: seven dives and the ending
- [ ] Difficulty curve played through and matched to the GDD (Gate A). Scripted divers match it at full and three-quarter speed; no notes from a person on dives 4-7 yet
- [ ] No dominant strategy found in play. Not checked with a person
- [x] **Approved** on 2026-12-25

## 5. QA, Playwright Smoke Test, Unslop Pass & Release

- [x] Smoke test passes on the release build, with zero console errors (Gate D). In Chromium; every dive also played in Firefox and WebKit, WebKit without sound because its Windows build has none
- [ ] Gates A, B and C re-checked on the release build. Screens, text and sound code checked; feel, difficulty and sound still need a person
- [ ] `/unslop` on all text, `/ui-rules` on all screens, `/simplify` on code. Read through by hand against the same rules, plus a bug review
- [ ] Holds 60 FPS on a mid-range phone. Not checked on a real phone; at phone size on a PC with the processor slowed 4 times, 54-60 FPS
- [x] Works from a subpath; font and asset licenses recorded
- [x] **Approved for release** on 2026-12-25
- [ ] Deployed; live URL tested and added to `CLAUDE.md`
