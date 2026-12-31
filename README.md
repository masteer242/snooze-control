# Snooze Control

A 3D co-op puzzle platformer. Tiny repair robots, fifty giant desks. Play solo, as a pair or as a crew of four.

## How it goes online
Cloudflare is connected to this repository, so every push to `main` updates the site.
Leave the build command empty. The deploy command is `npx wrangler deploy`.

If the Cloudflare project has a different name, change `name` in `wrangler.toml` to match it.

To play together: open the site, choose Pair or Crew of four, open a room and send the invite link or the five-letter code.

## What is what
- `worker.js`: room server. One room per code, four players at most, nothing is stored
- `public/js/main.js`: rules, controls, camera, menus and the lobby
- `public/js/levels.js`, `bedroom.js`: levels 1 to 10
- `public/js/levels2.js`: levels 11 to 20
- `public/js/levels3.js`, `levels4.js`: levels 21 to 50
- `public/js/puzzle3.js`: the mechanics those levels use: carousels, tides, light beams, ice, wind, mazes, trains and the vacuum
- `public/js/people.js`: what the people in the room do when a job is finished
- `public/js/puzzle.js`: plates, pencil bridges, lifts, codes, relays, levers and weights
- `public/js/riddles.js`: passwords, phone numbers, tunes and other clue sets
- `public/js/state.js`: robot roles and shared progress
- `public/js/net.js`: online play
- `public/js/kit.js`: furniture, props, lights and the room, shared by every level
- `public/js/human.js`, `bot.js`, `clock.js`: characters and the alarm clock
- `public/js/engine.js`, `tex.js`, `audio.js`, `physics.js`, `merge.js`: graphics, textures, sound, collisions, batching
- `public/lib`: three.js 0.180.0 (MIT licence)
