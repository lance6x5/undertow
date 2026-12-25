# Undertow: Art Direction

**Status**: Approved 2026-12-24. On the same day the user found the code-built models dated and approved photo scans; all three dives use them.

Gate B: no rendering code until this is approved. See [style-frame.html](style-frame.html) for the look in motion. It is a mockup for approval; none of it moves into `src/`.

## Visual Theme

- **In one sentence:** A drowned harbor town in green daylight, seen from inside a copper helmet's world.
- **Mood:** Heavy, curious, uneasy
- **References:** Archive photographs of standard-dress divers; wreck photography for rust and falling light; museum relics with real wear
- **Avoid:** Tropical reef colors, cartoon fish, glowing sci-fi suits
- **Shape language:** Ines is round and heavy: helmet, boots, coils. The town is straight lines gone crooked. The eel is the only long curve.

## Color Palette

Six key colors. Lights, characters, effects and HUD use only these. Real materials vary around them as light falls on them, and no new hue is added.

- **Background**
  - Hex: `#03161C`
  - Used for: The darkest areas
- **Midground**
  - Hex: `#12535A`
  - Used for: Open water and fog
  - Contrast against background: 2.1:1, low on purpose
- **Foreground**
  - Hex: `#DCEFE6`
  - Used for: Text, bubbles, daylight
  - Contrast against background: 15.4:1
- **Interactive / danger**
  - Hex: `#FF7A62`
  - Used for: The eel's light, low air
  - Contrast against background: 7.2:1
- **Accent / reward**
  - Hex: `#F0C46A`
  - Used for: Brass, relics in lamp light, money
  - Contrast against background: 11.3:1
- **Copper**
  - Hex: `#CE7A46`
  - Used for: Helmet, rust
  - Contrast against background: 5.7:1

- Danger and reward also differ in shape or motion, never in color alone.
- Squint test: in a blurred grayscale screenshot, the player and threats still stand out.

## Layering & Atmosphere

- **Water**
  - Content: Color that deepens with depth
  - Treatment: Water swallows red first, then green, then blue; it is bright toward the sun and nearly black below
- **Far**
  - Content: Hull, masts and roofs as shapes
  - Depth: true 3D
  - Treatment: Fades by 40 m
- **Play field**
  - Content: Sand, wreck, relics, Ines
  - Depth: true 3D
  - Treatment: Full materials; moving light patterns from the surface
- **Water life**
  - Content: Silt, bubbles, kelp, a shoal
  - Depth: true 3D
  - Treatment: Instanced
- **Screen**
  - Content: Vignette that closes as air drops
  - Depth: fixed
  - Treatment: The air meter is also the light

- **Light:** Daylight falls through moving ripples and fades with depth. Below 50 m the hand lamp is the only light, and it shows where you are.
- **Ambient motion:** Kelp leans with the current, so it shows which way you will be pushed
- **Texture:** Sand, stone, slate, wood, rust and canvas are photo scans. Silt and weed settle on whatever faces up, so scans from different places look like one drowned town

## 3D Rendering Style

- **Method:** WebGL through Three.js (MIT license), kept in the repo at `vendor/three/` so the game has no build step and no outside server. Places and props are photo scans from Poly Haven (CC0), shrunk and kept in `assets/`; see `assets/CREDITS.md`. Ines, the eel, the bell, fish and weed are built in code, and so are the Corrigan and the town houses, which wear scanned steel, brick and wood.
- **Realism means:** believable proportions, physically based materials, one clear light source, and wear on everything. It does not mean scanned people.
- **Faces:** covered or too far to read, by design. Hood, helmet or window. Character comes from posture and movement.
- **Camera:** Side-on and slightly above, 44° lens. It drifts behind the turn, pulls in through doorways and tilts up during a haul.
- **Scale:** Ines is 1.9 m tall in the helmet; the Corrigan is about 17 m from seabed to rail
- **Finish:** filmic tone mapping, soft glow on real light sources only, light grain

- **Helmet**
  - Look: Copper with green wear in the seams, brass rims, dark glass
  - Roughness: 0.25-0.5, metal
- **Diving dress**
  - Look: Ribbed canvas, damp and dusty
  - Roughness: 0.8-1
- **Wreck**
  - Look: Plate steel, rust eating through to holes and ribs
  - Roughness: 0.3-0.9, metal only where bare
- **Sand**
  - Look: Ripples with silt that lifts and settles
  - Roughness: 0.95
- **Relics**
  - Look: Brass, fired clay, glass; each with its own wear
  - Roughness: 0.2-0.95

**Performance budget** (to be proven in Phase 2 on a real phone)

| | Desktop | Phone |
|---|---|---|
| Draw calls | 400 | 150 |
| Triangles | 900,000 | 250,000 |
| Shadow maps | 2 at 2048 px | 1 at 1024 px |
| Pixel ratio | up to 1.5 | up to 1.25 |
| Glow and focus passes | on | glow only |

- Repeated objects are instanced or merged, and textures load once, before the title.
- If frames drop below 50 FPS for 2 s, quality steps down in this order: focus blur, shadows, rain and dust, pixel ratio. The rules of the game never change.
- Without WebGL, the page says so in plain words.

## Typography

- **Display**
  - Font: Saira Stencil One
  - Weight and size: 400, 150 px title
  - Source and license: Google Fonts, SIL Open Font License; self-host in `assets/fonts/`
- **HUD**
  - Font: Barlow Semi Condensed
  - Weight and size: 600, 28 px, tabular numbers
  - Source and license: Google Fonts, SIL Open Font License; self-host in `assets/fonts/`

## Animation/Juice Spec

- **Direction of the world:** Down is slow and out is slower. Bubbles always rise, so up is never in doubt.
- **Cause first:** every reaction starts on the frame that causes it, never shortly after.
- **Weight:** heavy things recoil slowly and small ones snap.
- **Stillness:** a short pause sits between the biggest action and its result.
- **No idle wobble:** nothing bobs or pulses unless it tells the player something.
- **Trails:** blur and echoes follow real speed, and are gone when motion stops.
- **Glow:** at most 45% opacity, darker and richer than the thing it surrounds.

- **Push off**
  - Motion: Body stretches, silt bursts from the boots
  - Particles: 20 silt
- **Take a relic**
  - Motion: The hand closes, the bag drops 6 cm
  - Hit-stop: 40 ms
  - Particles: silt cloud
  - Popup: value
- **New corner**
  - Motion: The hose jerks tight and hums; the pump beat stumbles
  - Shake: 2 px, 90 ms
  - Particles: rust flakes
  - Popup: corner count on the gauge
- **Haul**
  - Motion: Line snaps straight, 0.3 s of stillness, then up
  - Shake: 4 px, 200 ms
  - Hit-stop: 60 ms
  - Particles: a curtain of bubbles
- **Eel strike**
  - Motion: Lamp light swings away; red fills the glass
  - Shake: 7 px, 200 ms
  - Hit-stop: 90 ms
  - Particles: silt and bubbles
  - Popup: -6 s
- **Loss**
  - Motion: The pump beat stops. 0.5 s of stillness. Bubbles thin out
  - Hit-stop: 150 ms
  - Particles: last bubbles

- **Between screens:** The hose. It runs from the title down to Ines, and every screen is somewhere along it. No crossfades.
- **UI transitions:** 150-250 ms, fast start and soft stop; they never delay a retry
- **Reduced motion:** no shake, flashes, slow motion or camera swing; fades replace movement

These motion rules adapt HeyGen's Apache-2.0 `hyperframes-animation` and `motion-doctrine` skills from scripted video to interactive play.

## Screens

- **Title:** Ines hanging in green light beside the Corrigan's bow
- **Pause:** Water stills; the menu is on Tobias's slate
- **Settings:** Volume is the pump wheel
- **Game over:** The hose from boat to helmet, with each corner marked
