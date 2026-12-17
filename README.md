# Echoes of Aethel — The Shattered Veil & Ashen Realm

A 3D open-world browser RPG built with **Three.js** and vanilla JavaScript. Explore a 10 km seamless overworld plus multiple realms, battle bosses, tame horses, adopt pets, build homesteads, enchant weapons and armor, and play **LAN Multiplayer** (Quest Game Together, Boss Battle Together, and Custom Map PvP).

## Running & LAN Multiplayer (All Players on the Same Server)

Start the LAN server from the project folder:

```bash
node lan_server.js
```

*(You can also run `npx serve .` for static hosting.)*

`node lan_server.js` prints:
- **Local:** `http://localhost:3000`
- **Network:** `http://<your-local-ip>:3000` (open this URL on other laptops/phones on the same Wi-Fi/LAN)

All devices connected to the same server automatically discover and share the LAN lobby, see each other's 3D avatars, floating nametags & HP bars, PvP hits, K/D scores, and `T`-key chat.

## Custom PvP Maps

- **Sunlit Colosseum**
- **Obsidian Pillars**
- **Skybridge Sanctum**
- **Twin Watchtowers**

Each map has its own environment, landmarks, spawn pads, obstacle density (`Sparse`, `Balanced`, `Heavy`), and collision boundaries.

## License

Released under the [MIT License](LICENSE).
