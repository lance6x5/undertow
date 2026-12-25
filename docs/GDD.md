# Undertow: Game Design

**Status**: First design approved 2026-12-24. Reworked the same day after the first playtest ("not fun yet": slow, no danger, annoying hose, bad controls). The rework was approved with Phase 2 on 2026-12-25. The plan for dives 4-7 was approved on 2026-12-25

Gate A: no gameplay code until this is approved.

## Core Loop

Swim out from the diving bell, grab what glows, and ride your own hose home before the corners, the eel or the current get you.

- **Every few seconds:** a coin line to follow, a corner to clear, a strike to dodge
- **Every 10-20 seconds:** a trip: out, take, ride back, bank it
- **Every dive:** 90 s of daylight and a money target that opens the next dive
- **Across sessions:** seven dives, a longer hose, and the story of the town below

## World & Characters

Saltmere was a fishing town until the sea wall failed one night in 1911. The steamer Corrigan came to take people off and went down on the harbor road. Nobody has said why it had turned back.

**The answer, told one relic at a time:** the Corrigan was clear of the harbor when her captain heard the church bell. Someone was still ringing it to guide people out, so he turned back for them. The first time you bank a relic, the end screen gives it one short line. Dives 1-3 leave clues, the engine room says the bell was heard, dives 5 and 6 follow the people who stayed, and dive 7 is the bell itself. The ringer was Tobias's sister, A. Reed: she sent him down to the boat and went up to ring. Bringing up the bell ends the story, with its own title and line on the end screen and three tolls. All lines are in `data/stories.js`.

- **Ines Calder**
  - Role: You. A salvage diver in a second-hand copper helmet
  - How you know them: Round helmet, heavy boots, ribbed canvas arms
- **Tobias Reed**
  - Role: Turns the air pump on deck. Talks to you in rope tugs: one for all well, two for come up
  - How you know them: A steady pump beat in your helmet
- **The Lantern Eel**
  - Role: Five meters long, with a light on a stalk. Patrols a loop you can learn
  - How you know them: The light is gold while it patrols and red when it has seen you
- **The people of Saltmere**
  - Role: Never seen. Their rooms are as they left them
  - How you know them: A laid table, a child's boot, a bell rope

## What Makes It Fun

**Signature mechanic: the hose.** It is your air, your leash and your way out. Clear, it fills your helmet as you swim. The first corner stops that, and each corner after it drains you faster. Hold the winch and you fly home along it at 15 m/s, around every corner you made.

- **First thrill:** a brass bell in open sand is in your bag within 5 s of the first dive.
- **The way out is your own doing:** every shortcut in is a corner the winch has to tear through.
- **Something is hunting:** the eel rears back before it strikes. Push off sideways and it misses.
- **Rooms change while you are inside:** taking a marked relic brings a wall or floor down. It can hurt you, and it opens a shorter way.
- **The sea moves:** every 21 s a surge sweeps open water. A rumble warns you; rooms shelter you.

## Player Fantasy

- **The player feels like:** quick, greedy and one second ahead of trouble
- **The moment they tell a friend about:** winching through three dark rooms with 2 s of air and an eel behind you, into the light of the bell
- **This game is not:** a shooter, or a breath-hold race

## Controls & Game Feel

- **Swim**
  - Keyboard / mouse: WASD, arrows, or hold the mouse to swim toward it
  - Touch: Drag anywhere; the stick follows the thumb
  - Gamepad: Left stick
  - Response: Full speed in about 0.2 s; the body turns level and kicks
- **Push off and dodge**
  - Keyboard / mouse: Space or click
  - Touch: Tap, or tap with a second finger while dragging
  - Gamepad: A
  - Response: 0.26 s at 2.4 times speed; costs 0.5 s of air
- **Winch**
  - Keyboard / mouse: Hold F, Shift or the right button; let go to stop
  - Touch: Hold the Winch button, 104 px
  - Gamepad: Right trigger or X
  - Response: Starts after 0.12 s. At the bell, a new hold of 0.7 s with money banked goes up
- **Drop the heaviest**
  - Keyboard / mouse: Q
  - Touch: Drop button, 64 px
  - Gamepad: B
- **Pause**
  - Keyboard / mouse: Esc or P
  - Touch: Pause button, 48 px

Relics and coins are taken by touching them. There is no take button.

Tuning values live in `data/`. These are starting points, to be adjusted by play.

- **Input buffer:** 120 ms
- **Relic and coin reach:** 1.5 m and 1.3 m, more than the model, so near grabs count
- **Hurtbox:** the eel bites within 1.15 m of the middle of the body, less than the model
- **Helmet air:** 30 s when full
- **Hose:** 60 m to start. Bends count at 35° or more; points within 1.3 m that turn the same way are one corner
- **Eel:** patrols at 3.4 m/s, chases at 5.4, rears back 0.5 s, strikes at 15 m/s. Sees 12 m, loses you after 3 s, stays 5 m from the bell

## Risk/Reward & Progression

- **Central tension:** The bag pays only at the bell. One more relic is worth more than a trip home, until it isn't.
- **Safe play:** Short trips with a straight hose never drown, but 90 s of daylight is too short to meet a target that way.
- **Dominant strategy check:** The winch is always the fastest way back, but each corner costs 2 s of air and heavy bags swim slower. Scripted divers that never turn back early drown on dives 2 and 3.

Places go in the order they were built and approved, each one deeper than the last. Money targets and hoses rise with them.

- **Dive 1, The harbor road, 22 m:** open sand. No forced corners. Teaches reading the hose
- **Dive 2, The Corrigan, 46 m:** decks and doors, 1-3 corners. Teaches planning a way out
- **Dive 3, The town, 68 m:** two houses, an eel in each. Rooms open up as they fall
- **Dive 4, The engine room, 57 m:** steady currents run through her in a ring. Going round with them is fast; the short way back is against them
- **Dive 5, Market street, 72 m:** dark enough that the lamp decides what you see, and one eel that patrols the whole street, sees further and forgets later
- **Dive 6, The sea wall, 80 m:** surges come every 15 s and push a third harder. Four places to shelter, far apart
- **Dive 7, The church, 92 m:** the church bell hangs in the tower, 103 m of hose away. Dark, with two eels and a current along the nave

**Formulas**

- **Helmet air** changes per second by corners on the hose: +6 at none, 0 at one, -1 at two, -2 at three or more. The bell fills 40 per second.
- **Winch** 15 m/s, minus 2 s of air per corner it tears through. The red mark on the air ring shows what the ride home costs from here.
- **Speed** `6 / (1 + 0.05 × weight)` m/s.
- **Daylight** 90 s. At 75 s Tobias tugs twice; at 90 s he winches you home.
- **Damage** an eel bite costs 6 s of air and knocks the heaviest relic loose; rubble costs 4 s.
- **Surge** first at 14 s, then every 21 s: 1.6 s of warning, 2.2 s of pushing at 5.5 m/s (dive 1: 70%).
- **Current** carries you at 3.2 m/s while you are in it, in rooms too. You swim at 6 with an empty bag and 4 with a weight of 10, so a full bag barely gains on it. A push off beats it, and the winch ignores it.
- **A huge relic** (weight over 10; only the church bell, 16) fits with at most 2 weight of other things, and slows the winch to 7.5 m/s. Going up with it finishes the last dive, whatever you have banked.
- **Relic value** `20 × weight × (1 + depth / 50)`. A coin is 5.
- **Targets** 350, 650, 800, 850, 900, 950 and 1000. Dive 1 stays gentle. A steady scripted diver meets the others in 30-70 s of the 90. One that swims a quarter slower still meets the first six and just misses the last. **Hose** 60, 80, 100 and 120 m, costing 0, 350, 900 and 1600.

**Pacing:** Trips of 10-20 s with a safe, bright moment at the bell between them.

## Win/Loss & Retry Flow

- **Win a dive:** Bank the target. What you bank is kept even if you drown later in the dive.
- **Loss:** Helmet air reaches 0 and 4 s of grace run out before you reach the bell.
- **Recovery:** The winch works during the grace. A lost dive costs the bag, never the bank.
- **End screen shows:** what you banked against the target, relics brought up or lost, the hose drawn with every corner that cut your air, and the story of one relic you had not read yet
- **Retry:** `R` or click/tap, instantly, with no reload
- **Kept after a loss:** money, gear, relics and their stories, settings

## Edge Cases

- **Tab hidden or window loses focus:** Auto-pause; no time passes in the simulation
- **Win and loss on the same frame:** Reaching the bell on the frame air runs out counts as reaching it
- **Two inputs in conflict:** Two directions add up; the winch wins over swimming
- **Window resized or phone rotated mid-run:** The view reframes; the hose keeps its shape
- **Restart pressed at any time:** Starts over at once; banked money is already saved
- **Saved data missing, corrupt or blocked:** Starts with defaults and plays normally; nothing is kept
- **Score or difficulty at its maximum:** Three corners drain fastest; more bends only make the winch dearer
- **A wall falls while the hose lies on it:** The hose is laid again along the shortest open way
- **The winch is let go beside a wall:** The diver is set down in the nearest open water
- **The hose is pulled to its full length:** Ines leans against it and stops; the hose hums and the gauge flashes its length

## Acceptance Criteria

- [ ] A new player understands the goal within 10 seconds, without a text wall
- [ ] Retry returns control within 100 ms
- [ ] A diver who winches on the mark always reaches the bell with air left, if nothing hits them on the way
- [ ] The number of corners shown always equals the bends that cut air
- [ ] No dive lasts longer than 90 s plus the ride home
