# Kenta: The Open Hand

A story-driven martial arts coming-of-age game built on the [Madness Engine](https://github.com/h1ddenpr0cess20/madness-engine). It's a spinoff of [Swords, Man.](https://github.com/h1ddenpr0cess20/swords-man) about one of its fighters: Kenta Oshiro, the man who fights swordsmen with his bare hands.

He starts at fifteen, a fisherman's son in a harbor town in Okinawa with a temper and a pair of fists. He ends at fifty-five as the Open Hand, the sensei who sends men home without their swords. The forty years between are eight chapters. In each one he is who he was then, and he fights like it.

```bash
npm install
npm run dev
```

`?chapter=<id>` starts the story at a chapter, skipping the menus. `?renderer=webgl` forces WebGL 2, and `?lowres` draws one pixel per CSS pixel.

## The story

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

Scenes are played on the engine's stage with its people. They walk to their marks, sit seiza, bow, and the camera cuts between a wide shot and whoever is talking. Lines are typed out with a voice blip for each speaker. Choices are remembered, and some come back later: whether he started the fight on the quay, whether he took the promoter's money, whether he gave a swordsman back his sword.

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

The music is new as well: one piece for each place and mood, written in the Ryukyu scale (sanshin, eisa drums, shakuhachi), built up as a fight gets closer.

## Modes

- **Story**: from the prologue, or Continue from where you left off.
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
npm test                      # the story's data, the save
npm run build
node tools/sim.mjs all 6      # every story fight, computer against computer: how often Kenta wins
node tools/tally.mjs ren19 4   # one fight in detail: what each side landed, move by move
node tools/landing.mjs        # does every move everyone owns land
node tools/places.mjs         # each place built headless: time, meshes, vertices
```

`src/story.js` is the story, written as beats. `src/director.js` plays them on the stage. `src/talk.js` handles the lines, choices, title cards and fades. `src/places.js` builds the places, `src/cast.js` defines Kenta's eight ages and everyone else, `src/match.js` and `src/fighter.js` run the fight, and `src/training.js` runs the board breaking.
