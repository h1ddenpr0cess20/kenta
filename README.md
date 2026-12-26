# Kenta: The Open Hand — Remastered

A story-driven martial arts coming-of-age game built on the [Madness Engine](https://github.com/h1ddenpr0cess20/madness-engine). It's a spinoff of [Swords, Man.](https://github.com/h1ddenpr0cess20/swords-man) about one of its fighters: Kenta Oshiro, the man who fights swordsmen with his bare hands.

He starts at fifteen, a fisherman's son in a harbor town in Okinawa with a temper and a pair of fists. He ends at fifty-five as the Open Hand, the sensei who sends men home without their swords. The forty years between are eight chapters. In each one he is who he was then, and he fights like it.

## Remastered edition

Kenta keeps his original face, build, hair, colors, fighting styles and progression across eight ages. The gi is fitted from the Captain Claude and Lovelace Blender wardrobes in [Madness Engine 958513c](https://github.com/h1ddenpr0cess20/madness-engine/commit/958513c60ecb6338198329b4152e3549160170b6). Sixteen character variants wear the new cut, including five stages of Kenta. The other fourteen wear fitted street clothes. In **Options**, set **Model Detail** to **High** for the most detailed face and hair. The standard setting uses lighter character meshes. Both use the new cotton textures.

Look for Shoei’s teal boat *Second Chance* on the quay. The orange of its net floats is the color Kenta takes to his own dojo.

Use Node.js 22.12 or later.

```bash
npm ci
npm run dev
```

Run `npm run build` to create a website in `dist` and `npm run preview` to serve that build locally. Run `npm run standalone` to package the game, the soundtrack and dialogue, the worker, fonts and artwork in one file at `dist/Kenta.html`.

`?chapter=<id>` starts the story at a chapter, skipping the menus. `?renderer=webgl` forces WebGL 2, and `?lowres` draws one pixel per CSS pixel.

## Explore Hamasaki

Select **Explore Hamasaki** from the main menu or launch with `?town`. Start at the fish landing in 1985. The waterfront runs 188 metres from the boatworks to Shell Beach. Three bridges cross the tidal channel to the pine courtyard, hill temple and tea garden. Walk south from the boatworks along the breakwater to the west light. Walk to a gold marker to take on a story encounter, or spend time training and running errands first. Fights take place in separate arenas. The eighth win leaves the town open for free exploration.

Use WASD or the left stick to walk. Hold Shift or guard to run. Turn with Q/E or the right stick, and press C to look forward again. Use Enter or the south button to interact. Tab or Escape opens the field journal. Select an activity to trace a route around buildings and across the bridges. The arrow beside the destination points along that route. Distances are straight-line metres. On touchscreens, drag to walk and tap the action prompt.

- **Purple** marks *The night boats*, an optional seven-stop story that starts at the float shop. Read the watch log, catch Kaori, stand your ground against Shinji and follow the story of a missing boat. Choose where the six lamps will hang for a permanent 5% power boost. Each completed stop opens a shortcut in **Return trips** in the journal. The trail stays available after the eighth memory.
- **Green** marks the dojo drill. Hit inside the band three times in five attempts for a 4% power increase. Train up to three times per life stage.
- **Red** marks an optional match. The first win at each age adds 1% power permanently.
- **Blue** marks pickup and delivery points. Complete three errands for up to 6% extra power.

Position and progression save in this browser. Options lets you restart either campaign independently. Free Fight shares people met and stages reached. The original dialogue and branching choices remain available in Classic story.

## Classic story

| # | Chapter | Year | Where | Kenta |
| --- | --- | --- | --- | --- |
| | Prologue: A Sword at the Door | 2025 | Oshiro Dojo | A runaway with a sword comes to his gate, and he tells the boy how he got here |
| 1 | The Harbor | 1985 | Hamasaki Harbor | 15, the harbor kid |
| 2 | The Empty Hand | 1985 | Kinjo Dojo | 15, white belt |
| 3 | The Rival | 1987 | Kinjo Dojo | 17, green belt |
| 4 | The Tournament | 1989 | Naha Budokan | 19, brown belt |
| 5 | Neon | 1994 | Kabukicho, Tokyo | 24, the doorman |
| 6 | The Mountain | 2001 | The Yanbaru | 31, the hermit's student |
| 7 | The Return | 2012 | Oshiro Dojo | 42, sensei |
| 8 | The Open Hand | 2025 | Oshiro Dojo | 55, the Open Hand |

Scenes are played on the engine's stage with its people. They walk to their marks, sit seiza, bow, and the camera cuts between a wide shot and whoever is talking. Characters speak as their lines appear. Press once while the text is typing to reveal it, then again to advance and stop the clip. In **Options**, **Story Voices** switches between **Remastered** and **Blips**. **Effects** sets their volume. Choices are remembered, and some come back later: whether he started the fight on the quay, whether he took the promoter's money, whether he gave a swordsman back his sword.

After the championship, Kenta goes back to the dojo before taking the ferry. A last spar with Yui and a little girl waiting on the step give him his first chance to teach. What he does comes back on the quay with Shoei in 2001 and again in the epilogue.

Most fights end with the loser on their knees, and the winner decides what happens next: **Heavy** for the knife-hand, or **Guard** for a bow to let them up. The epilogue counts which he did. Some fights have to be won, and the story waits until you do; you can try again, or try again on an easier difficulty. Others can be lost, and the story goes on a different way. Spars in the dojo have their own goals, such as landing four hits on Yui or one on her grandmother. Twice the story stops for board breaking, a timing meter where you strike in the gold.

## Kenta, by age

| Age | Title | Stance | Chain | Heavy | Kick |
| --- | --- | --- | --- | --- | --- |
| 15 | The Harbor Kid | Boxing | Jab, Cross | Haymaker | Front Kick |
| 15 | White Belt | Karate | Lunge Punch, Reverse Punch | One Blow | Front Kick |
| 17 | Green Belt | Karate | Lunge, Reverse, Palm Heel | One Blow | Front Kick |
| 19 | Brown Belt | Karate | Lunge, Reverse, Palm Heel | Knife Hand | Roundhouse |
| 24 | The Doorman | Boxing | Jab, Cross, Elbow | Elbow Smash | Roundhouse |
| 31 | The Hermit's Student | Karate | Lunge, Reverse, Palm Heel | Spinning Back Kick | Roundhouse |
| 42 | Sensei | Boxing | Jab, Cross, Hook | Spinning Back Kick | Front Kick |
| 55 | The Open Hand | Boxing | Jab, Cross, Hook | Spinning Back Kick | Front Kick |

His health, speed and power grow chapter by chapter, from 74 health and 0.74 power at fifteen to 130 health and 1.3 power at fifty-five.

Kenta is the only character taken from Swords, Man. Everyone else is new: his father Shoei; Haru Kinjo, the old woman who teaches him karate, and her granddaughter Yui; Ren Takamine, his rival; the street fighters of the harbor, the tournament fighters of Naha, the knife and the katana of Kabukicho; Choko Shiroma, the hermit of the Yanbaru; and the swordsmen who come to his dojo at the end.

## The places

All built from the engine's parts: its buildings (machiya, izakaya, konbini, danchi, neon towers, the fishery, the lighthouse, the water tower), its trees, rocks and props, its painted skies and rooms, and its ocean.

- **Hamasaki Harbor**: the quay at dusk, with boats, the town behind, and his father's floats.
- **Kinjo Dojo**: seventy years of bare feet on the same boards, with makiwara, hojo undo jars and the kamiza.
- **Naha Budokan**: the All-Okinawa Championship, 1989, with a full crowd round one mat.
- **Kabukicho**: a back alley in the rain under the neon.
- **The roof of Club Kuroda**: twelve floors up, over the city at night.
- **The Yanbaru**: a clearing in the northern forest, with a waterfall, a torii and the hermit's hut.
- **Oshiro Dojo**: his own place on the bluff, with coral walls, shisa on the gate and orange floats along the eaves.

The new score follows Kenta from the fishing village to Tokyo and back. Unarmed fights use *Bare Knuckles*. Drawing a weapon brings in *Steel on the Beach*. The music returns to the scene when the fight ends.

## Modes

- **Explore Hamasaki** follows Kenta from the quay to his own dojo.
- **Classic story** starts with the prologue or continues from your last chapter.
- **Chapters**: play any chapter you have reached again.
- **Free Fight**: any of Kenta's eight ages against anyone the story has introduced, in any place you have been.
- **Options**: difficulty (Story, Normal, Hard), text speed, music and effects volume, screen shake, graphics and model detail, restarting the story, erasing the save.

## Controls

| | Keyboard | Controller |
| --- | --- | --- |
| Move | WASD / arrows | Left stick |
| Strike (again as it lands, to chain) | J or Z | X (west) |
| Heavy · at the end, the knife-hand | K or X | Y (north) |
| Kick (through a guard) | L or V | B (east) |
| Dodge | Space | A (south) |
| Guard (hold) · at the end, the bow | Shift | RB |
| Ki Art (when the Ki is full) | U | LT |
| Kiai | T | LB |
| Advance a line · choose | Enter, J, or click | A (south) |
| Pause · skip a scene | Esc | Start |

On a touch screen the fight has its buttons, and a tap moves a line on.

## Development

```bash
npm test                      # story, saves, speech, character geometry, boats and town
npm run build
node tools/sim.mjs all 6      # every story fight, computer against computer: how often Kenta wins
node tools/tally.mjs ren19 4   # one fight in detail: what each side landed, move by move
node tools/landing.mjs        # does every move everyone owns land
node tools/places.mjs         # each place built headless: time, meshes, vertices
node tools/bake-crowd.mjs     # the Budokan crowd, baked from the engine's human (again after the engine pin moves)
```

`src/story.js` is the story, written as beats. `src/director.js` plays them on the stage. `src/talk.js` handles the lines, choices, title cards and fades. `src/places.js` builds the places, `src/cast.js` defines Kenta's eight ages and everyone else, `src/match.js` and `src/fighter.js` run the fight, and `src/training.js` runs the board breaking. `src/crowd.js` seats the Budokan crowd: a few people made with the engine's own human, simplified by `tools/bake-crowd.mjs` into `src/crowd.data.js` and drawn as instanced copies.


Hamasaki’s walkable ground, scenery positions and collisions are in `src/island.js`. The town is built in `src/town.js`. The journal and map use `src/explore.js` and `src/chart.js`, with progress in `src/journey.js`. The shopfront details in `src/shopfront.js` are shared with the story arenas.

Barlow Condensed and Shippori Mincho are bundled under the SIL Open Font License. See `public/fonts` for their licenses.

## Character assets

The two extracted wardrobe files are checked in. To refresh them, check out the pinned engine revision and run `node tools/tailor.mjs /path/to/madness-engine`. The game binds the jacket, stitching, belt and pants to the original skeleton in `src/tailoring.js`. Each finished uniform has nine meshes and 92,400 triangles. The pattern layout matters for the collar, lapels and cuffs. Check the seam indices before changing the engine pin. Use `node tools/cast-check.mjs` to build and pose all 30 variants.

To bake the cotton color, surface detail and weave maps again, run `python3 tools/cotton.py` with Pillow and NumPy installed. The skin and clothing finishes are applied in `src/portrait.js` and `src/wardrobe.js`.

## Soundtrack and story audio

Eleven original instrumental cues made with Sound are in `public/score`. Each MP3 plays its introduction once, then repeats from the beat marked in `src/music.js`. The player crossfades on the Web Audio clock and keeps the last cue available for the return from a fight. **Music** controls the score. **Effects** controls speech, blips and action sounds.

The remaster uses 301 new Sound recordings across 18 roles. All 357 lines retain their subtitles. Sora’s 16 lines, Kenta’s 24 lines in the harbor, dojo and rival chapters, and Yui’s 16 lines in the dojo and rival chapters are subtitle-only. The remaster includes no legacy voice recordings or speech generators. If a file is unavailable, its subtitle stays on screen. Select **Blips** to use typing sounds throughout the story.

Run `node tools/lines.mjs` to list each speaker, direction, chapter, subtitle and ID. Run `node tools/lines.mjs --missing` to see just the lines that still need recordings. The game uses `src/voice.json` to match each role and subtitle to its ID. To add a reviewed recording, save it as `public/dub/<id>.mp3` and add the ID to `src/dub.json` in sorted order. The dialogue files use mono 32 kHz MP3 at 96 kbps with mastering targets of −18 LUFS and −2 dBTP.
