# Echoes of Aethel — The Shattered Veil & Ashen Realm

**Echoes of Aethel** is an ad-free 3D indie open-world action RPG built with **Three.js** and JavaScript. Explore a 10 km seamless overworld and multiple realms, progress through quests, tame mounts, adopt companions, craft and enchant gear, and play **Quest Game Together** over LAN.

## Key Features

- **Modular RPG Systems (`src/rpg-systems.js`):** XP & leveling, character classes (*Aethel Warden*, *Veil Bladeweaver*, *Cinder Ironclad*), skill tree upgrades, field crafting, dodge roll (`Shift` on ground), guard & timed parry (`B`), boss phase escalation, dynamic weather particles, and controller/gamepad support.
- **Open World & Quests (`index.html` & `enhancements.js`):** Multi-region overworld, twilight/ashen/nexus/shrine/burrow realms, NPC dialogue, inventory, world map (`M`), help guide (`H`), and 11-language settings (`O`).
- **LAN Quest Game Together (`lan_multiplayer.js` & `lan_server.js`):** Co-op quest progression, live 3D party avatars, chat (`T`), reconnection handling, and server-side validation.

## Quick Start & Installation

```bash
# 1. Start the LAN Quest server (serves the game + LAN relay on port 3000)
node lan_server.js

# 2. Run automated tests
node tests/rpg-test-suite.js
```

*(Static servers such as `npx serve .` also work for single-player and localhost multi-tab play.)*

## Media (Screenshots & Gameplay Videos)

- **Screenshots & Gameplay Clips:** Add capture files under `docs/media/` (e.g., `docs/media/overworld.png`, `docs/media/aethelhaven.png`, `docs/media/lan-coop.mp4`) and link them here as new captures are recorded.

## Documentation & Project Files

- [Architecture Guide](docs/ARCHITECTURE.md)
- [Contributing Guidelines](CONTRIBUTING.md)
- [Development Roadmap](ROADMAP.md)
- [Automated Test Suite](tests/rpg-test-suite.js)
- [License](LICENSE)
