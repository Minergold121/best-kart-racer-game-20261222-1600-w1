# best-kart-racer-game-20261222-1600-w1

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Minergold121/best-kart-racer-game-20261222-1600-w1/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Minergold121/best-kart-racer-game-20261222-1600-w1/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**PRISM PEAK GP** — a bright pseudo-3D kart racer on a dawn coast circuit of
sunflowers, palms, prism crystals, balloons and grandstands. You start at the
back of an 8-kart grid and chase **VESPERA, the Dusk Champion**, plus Marigold,
Solene, Pip, Bramble, Tansy and Orlo over **3 laps**.

The one original mechanic is **SUN GATE THREADING**: glowing gates stand on the
track with a sun-disc window that wanders across the road. Thread the window to
charge your **PRISM meter** (streaks count); a full meter fires a Prism Boost.
Drifting (Shift + steer, release to boost) charges it too, so the fastest line
is a dance between gate windows and corner drifts.

- Prism cubes grant items, weighted by position: **Sunburst** (boost),
  **Comet** (homes on the kart ahead), **Honey Slick** (dropped behind),
  **Prism Shield** (blocks one hit), **Starfruit** (invincible + fast).
  AI racers pick up and use items too; boost pads sit on corner exits.
- Dense HUD: position, lap, race/best-lap timers, gate streak, live
  leaderboard tower with gaps, circuit minimap with all 8 karts, speedometer,
  prism meter and item slot.
- Countdown start lights, final-lap call, confetti finish with full results,
  pause/restart/mute, mouse/touch steering, procedural WebAudio (engine hum,
  gate chimes, item jingles). Fully offline static files under `game/`,
  no library, no network.

Controls: ↑/W accelerate · ←→/AD steer · SHIFT drift · SPACE item ·
↓/S brake · P pause · R restart · M mute · Enter/click to start.

Run locally: `node serve.ts` then open http://localhost:8080
(or serve `game/` with any static server). `main.ts` hands the entry in:
it copies `game/` + `screenshots/` to `/output` (`MAKEFUN_OUTPUT_DIR`
outside the grader) and writes `dossier.json` with the kit's
`vendor/makefun-game.ts`, unchanged.
