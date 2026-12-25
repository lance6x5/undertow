# Undertow: Audio Spec

**Status**: Approved 2026-12-24

All sound is synthesized with the Web Audio API.

## Direction

- **Sound world:** Inside a helmet: pump beat, breath, creaking rope, far metal
- **Key and scale:** E minor pentatonic; tonal sounds stay in it
- **Avoid:** Whale-song clichés, pirate tunes
- **Sound that informs:** The pump beat is your air. It slows with every corner on the hose, matched by the gauge and the bubbles.

## SFX Map

- **UI click**
  - Synthesis: Brass tick: two short sines
  - Pitch: E5 + B5
  - Length: 50 ms
  - Gain: 0.18
- **Action: stroke**
  - Synthesis: Filtered noise swell
  - Pitch: 300 Hz
  - Length: 260 ms
  - Gain: 0.25
  - Variation: ±8% filter
- **Hose: new corner**
  - Synthesis: Rope creak, then a skipped pump beat
  - Pitch: 180 Hz
  - Length: 350 ms
  - Gain: 0.34
  - Variation: lower per corner
- **Action: haul**
  - Synthesis: Two rope tugs and a winch
  - Pitch: 90 Hz rising
  - Length: 600 ms
  - Gain: 0.38
- **Hit: strike**
  - Synthesis: Low thump, detuned
  - Pitch: E1
  - Length: 240 ms
  - Gain: 0.50
- **Reward: relic**
  - Synthesis: Dull bell; heavier is lower
  - Pitch: E3 down to E2
  - Length: 380 ms
  - Gain: 0.38
  - Variation: pitch from weight
- **Reward: bank**
  - Synthesis: Plucked rise, one note per relic
  - Pitch: E minor pentatonic
  - Length: 80 ms each
  - Gain: 0.32
  - Variation: climbs per relic
- **Ambient bed**
  - Synthesis: Low noise, darker with depth
  - Pitch: under 200 Hz
  - Length: loop
  - Gain: 0.09
  - Variation: filter follows depth
- **Win sting: season end**
  - Synthesis: Brass swell
  - Pitch: E-B-E
  - Length: 1.6 s
  - Gain: 0.48
- **Fail sting**
  - Synthesis: Heartbeat slows and stops
  - Pitch: 60 Hz
  - Length: 1.2 s
  - Gain: 0.45

## Mix and Behavior

- **Routing:** SFX and ambient buses -> master gain -> compressor -> output
- **Unlock:** create or resume the `AudioContext` on the first user gesture
- **Clicks:** every sound has a short attack and release; none starts or stops dead
- **Voice limit:** 16; the oldest quiet sound is dropped first
- **Pause or hidden tab:** the ambient bed fades out and SFX stop
- **Settings:** volume and mute persist between visits
- **No sound-only information:** each cue has a visual match
