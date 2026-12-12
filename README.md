# NEON RPG

A neon-styled top-down shooter RPG built for grinding: hunt, collect loot, upgrade your weapons, and beat the bosses.

Pure HTML5 Canvas + JavaScript, with no build step and no external assets. Sound effects and background music are synthesized with WebAudio.

## How to run
Open `index.html` in a browser. Or serve it locally:

```bash
python3 -m http.server 8000
```

Progress is saved automatically to the browser's localStorage.

## Controls
| Action | Keyboard / Mouse | Touch |
|---|---|---|
| Move | WASD / arrow keys | Drag anywhere on screen (virtual joystick) |
| Fire | Auto-aim (hold the mouse button for manual aim) | Auto-aim |
| Dash (invincible) | Space / Shift | DASH button |
| Overdrive | E / Q (when the gauge is 100%) | OD button |
| Pause | Esc / P | ❚❚ button |

## Systems
- **Stages**: kill enough enemies to fill the gauge and the boss appears. Cleared stages can be replayed for grinding at any time (auto-repeat option available). A first clear doubles the rewards.
- **Bosses (5 kinds, each with a Phase 2)**: Hex Warden, Prism Serpent, Void Reactor, Chrome Titan, Overmind. Every 5 stages the zone changes and bosses return at a higher tier with stronger patterns.
- **Weapons (6 kinds)**: Pulse Blaster, Scatter Shot, Swarm Missile, Arc Coil, Rail Lance, Nova Cannon.
- **Enhancement (+N)**: no upper limit. Success rate drops at higher levels, and each failure adds a pity bonus to the next attempt. From +10, cores are required and a failure can drop the level by 1 (downgrade protection available). Every +5 unlocks a breakthrough effect (extra shots / chains / missiles, etc.).
- **Permanent upgrades**: attack, fire rate, HP, armor, regen, move speed, crit chance and damage, magnet range, credit gain.
- **Elites**: enemies with a gold outline drop cores.

## Structure
```
index.html
css/style.css
js/core.js     utilities
js/audio.js    synthesized SFX + generative music
js/data.js     weapon/enemy/boss/upgrade data and balance formulas
js/save.js     save/load
js/fx.js       particles, glow, shockwaves, floating text
js/bosses.js   boss AI patterns + rendering
js/game.js     game engine (player, enemies, projectiles, loot, rendering)
js/ui.js       title, hangar, enhancement, HUD, modals
js/main.js     bootstrap
```

---

# 환장 RPG (`hwanjang/`)
A funny idle clicker RPG in a single file. Open `hwanjang/index.html`.
- A knight auto-fights silly monsters; tap the battle screen for extra damage and combos.
- Every 10 kills a boss appears with a 30-second timer. Losing sends you back to farming.
- Sword enhancement: from +10 a failure drops a level and can shatter the sword back to +0 (protection scrolls prevent it).
- Pet gacha (N/R/SR/SSR/UR), rebirth stones for permanent bonuses, offline gold.

---

# 환장 RPG 3D (`hwanjang3d/`)
A third-person 3D action RPG built with three.js (r128 from cdnjs). Open `hwanjang3d/index.html`.
- An 800×800 open world: a walled town in the middle (safe zone, no monsters, fast regen) and four regions around it: 햇살 초원 (Lv1–12), 버섯 숲 (Lv10–22), 모래 사막 (Lv20–32), 얼음 설원 (Lv30–45).
- Around 170 monster camps with 12 funny monster types, plus 4 field bosses with telegraphed patterns (jump, circles, bullet rings, charges, breath) and an enrage phase. Bosses respawn every 2 minutes.
- Pets: hatch eggs at the pet trainer (10 pets, N to UR rarity, duplicates add stars). The active pet follows you, attacks monsters and gives gold/XP/attack/HP bonuses.
- Mounts: buy at the stable (donkey, giant chicken, wolf, unicorn, golden cloud that crosses water). V to ride; attacking dismounts.
- The job instructor is hidden outside town, somewhere between the plains and the mushroom forest; a purple light beam shows up when you get close. Novice, then warrior / archer / mage at Lv10, then two advanced jobs each at Lv30 (berserker, paladin, ranger, sniper, archmage, elementalist). Each job has its own weapon, look and Q/E/R/F skills.
- Blacksmith: weapon and vest enhancement up to +30. From +10 a failure can break the item back to +0 unless a protection scroll is used. Shop: potions and scrolls. Village chief: a chain of quests.
- Controls: WASD to move, drag to turn the camera, click to attack, Q/E/R/F skills, Space jump, Shift dash, 1/2 potions, G talk, T return to town, M map. Touch: joystick, buttons and camera drag.
- Graphics: bloom glow with MSAA, swaying grass and trees, animated water, region particles (fireflies, snow, sand, pollen), region-tinted fog, flying coin drops and hit-stop. A button under the minimap switches between high quality and fast mode.
- Progress saves to localStorage.

```
hwanjang3d/index.html   UI, HUD, styles
hwanjang3d/js/world.js  terrain, biomes, nature instancing, sky, town, boss altars, collisions
hwanjang3d/js/models.js characters, weapons, monster models and animation, effects
hwanjang3d/js/pets.js   pet and mount data, models and animation
hwanjang3d/js/post.js   three.js r128 postprocessing (bloom), copied from the three npm package (MIT)
hwanjang3d/js/game.js   game logic: player, jobs, skills, monster/boss AI, NPCs, quests, HUD, input
```

---

# 네온 RPG — WebGPU (`neonrpg3d/`)
The 3D RPG above rebuilt on the three.js WebGPU renderer (r187, loaded from jsdelivr with unpkg as a fallback). Open `neonrpg3d/index.html`. Gameplay and saves are the same, but the save key is separate (`neonrpg3d.v1`).
- Rendering uses `WebGPURenderer`. Browsers without WebGPU fall back to its WebGL2 backend automatically, and the title screen shows which backend is in use. Add `?gl` to the URL to force WebGL2. If the GPU device is lost, the game saves and reopens in WebGL2.
- All custom shaders are written in TSL (three.js node shaders), which compile to WGSL on WebGPU and GLSL on WebGL2:
  - sky with sun and horizon glow
  - safe-zone barrier
  - wind on instanced grass and trees
- Region particles are GPU-driven. Thousands of fireflies, snowflakes, sand grains and pollen are positioned in the vertex shader from instance index and time, with no per-frame CPU updates.
- Three job instructors, each hidden in a different place with its own camp and beam colour:
  - ⚔️ warrior instructor 강철주먹 바위 사범, on the rocky hills toward the snowfield
  - 🏹 archer instructor 바람눈 세린, at the forest edge
  - 🔮 mage instructor 별빛 마녀 루나, by the southern lake
- Each instructor teaches only their own class, and the second advancement is taken from your own instructor.
- A neon guide arrow at your feet and a label at the top of the screen show the way to the current quest target (NPC, hunting ground, boss altar or instructor) with the distance. For hidden instructors it only points to the rough area.
- Field bosses were redesigned to look scary:
  - 맹독의 폭군 킹슬라임: a toxic jelly with a glowing core, fangs and a spiked iron crown
  - 저주받은 고목 정령: a rotten tree with burning eyes and maw, dead-branch antlers and blood-red leaves
  - 불멸왕 파라오: a mummy giant with a golden mask, lapis headdress, ankh staff and orbiting scarabs
  - 종말의 서리룡: a black dragon with an ice core, spines, fangs and bone-ribbed wings
- Boss presentation:
  - a letterboxed title cut-in with a roar and screen shake when a boss wakes
  - a glowing rune circle underneath, pulsing eyes and embers
  - in the enraged phase (below 50% HP): the boss grows larger, turns red and flares up
  - the camera pulls back during boss fights so the whole boss stays in view
- People (player and NPCs) have taller, cooler proportions: small heads, eyebrows, nose, hair styles, shoulder pads, robes. Monsters keep their round, funny look.
- Post-processing runs through `RenderPipeline`: an MSAA scene pass, a bloom node and a light vignette.
- Files:
  - `js/boot.js`: loads three.webgpu.js, then the game scripts.
  - `js/bloom.js`: the r187 BloomNode, adapted to use the global THREE (MIT).
  - The other files are the game itself.
