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
