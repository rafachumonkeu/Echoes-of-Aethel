# Echoes of Aethel — Architecture Guide

## Modular Structure

- `index.html`: Core Three.js world renderer, terrain & biome generator, quest engine, dialogue/inventory/map UI, and main game loop.
- `enhancements.js`: Procedural symphonic audio engine, touch controls, character speech/portraits, floating combat numbers, clouds, and localization.
- `src/rpg-systems.js`: Modular v8 RPG layer managing XP/leveling, character classes, skill tree upgrades, field crafting, dodging/blocking/parrying, boss phases, dynamic weather particles, and controller input.
- `lan_multiplayer.js`: Client-side LAN Quest Game Together lobby, state synchronization, 3D party avatars, and chat.
- `lan_server.js`: Lightweight zero-dependency Node.js static + LAN relay server (`/lan/join`, `/lan/config`, `/lan/sync`, `/lan/leave`) with input sanitization, rate limiting, and reconnection grace.
- `tests/rpg-test-suite.js`: Automated verification suite (`node tests/rpg-test-suite.js`).
