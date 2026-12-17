# Echoes of Aethel — The Shattered Veil & Ashen Realm

A 3D open-world browser RPG built with **Three.js** and vanilla JavaScript. Explore a 10 km seamless overworld plus multiple realms (Twilight Citadel, Shattered Nexus, Ashen Realm, Abyssal Depths, Shrines, and Part 2 & Part 3 expansion realms), complete over 280 chapters of quests, tame horses, adopt pets, build homesteads, enchant weapons and armor, and battle towering bosses — completely **ad-free** and ready for **GitHub Pages** or **LAN Multiplayer**.

## Features

- **5 Game Modes:** Quest Game (Easy / Medium / Hard), God Simulator, Training Grounds, Battle Mode, and **🌐 LAN Battle Lobby (Multiplayer)**.
- **LAN Battle Lobby (`npx serve .`):** Host or join **PvP Duels** and **Co-op Boss Battles** with zero backend server required — automatic 1-click discovery on `localhost`, plus direct peer-to-peer WebRTC Invite/Join codes across laptops and phones on the same Wi-Fi, with 3D avatars, floating nametags, live HP bars, K/D scoreboard, and `T`-key quick chat.
- **128-Bar Dynamic Symphonic Soundtrack:** 8 distinct 16-bar orchestral movements (felt piano, Celtic harp, detuned orchestral strings, expressive solo flute, French horns, cello bass, celesta bells, and taiko/brushed percussion) mastered through stereo cathedral reverb, ping-pong delay, and compression, dynamically adapting to towns, night, combat, bosses, and realms.
- **Distinct Character Voices:** 27 unique NPC voice profiles with natural clause phrasing & micro-prosody, plus an optional **RPG Formant Voice Synth** mode (Zelda-style expressive vocal synthesis with zero robotic TTS).
- **Clean, Customizable HUD:** Sleek translucent HUD with a one-key **Minimal / Cinematic HUD (`U`)** mode and individual toggles in **Settings (`O`)** for Quest Log, Quest Compass, Minimap, Clock, Controls Hint, Crosshair, Damage Numbers, Speech Bubbles, Screen Shake, and HUD Opacity.
- **Desktop & Mobile Ready:** Full Pointer Lock FPS controls on desktop, plus on-screen joystick, touch look drag, quick weapon bar, and auto-attack toggle on mobile/tablet (`?touch=1` forces touch UI).
- **11 Languages:** English, Chinese, Hindi, Spanish, Arabic, Hebrew, French, Bengali, Portuguese, Indonesian, and Urdu.
- **Offline Browser Saves:** Automatic `localStorage` autosave with zero external tracking or ads.

## Controls

| Action | Desktop | Mobile |
| :--- | :--- | :--- |
| Move | `W A S D` | On-screen Joystick |
| Look | Mouse | Drag right side of screen |
| Jump / Glide | `Space` / `Shift` | `JUMP` / `GLIDE` |
| Attack / Primary Action | Left Click | `ATK` / `AUTO` |
| Interact | `E` | `E` |
| Switch Weapon | `1` – `5` | Top Weapon Bar |
| Inventory / Eat Food | `Q` / `R` | `BAG` / Potion button |
| World Map | `M` | `MAP` |
| LAN Battle Chat | `T` | — |
| Settings (HUD, Music, Voices, Lang) | `O` | ⚙️ Settings button |
| Minimal / Cinematic HUD | `U` | Settings → HUD & UI |
| Help Guide | `H` | `?` |

## Running Locally

Because `index.html` uses ES Modules (`<script type="module">`), serve the folder with a static HTTP server rather than opening it via `file://`:

```bash
npx serve .
```

`npx serve .` prints two URLs in your terminal:
- **Local:** `http://localhost:3000` (for your own computer)
- **Network:** `http://<your-local-ip>:3000` (e.g., `http://192.168.1.42:3000` for other devices on your Wi-Fi)

*(You can also run `python3 -m http.server 8000` if you prefer Python.)*

## 🌐 LAN Multiplayer (Battle Lobby with `npx serve .`)

The **LAN Battle Lobby** works directly over `npx serve .` with **no separate multiplayer server** required.

### Option A — Quick Localhost Test (Same Computer, 1-Click Join)
1. Start the server in the game folder:
   ```bash
   npx serve .
   ```
2. Open `http://localhost:3000` in **Tab 1**, click **🌐 LAN Battle Lobby**, pick your Name, Armor Color, Battle Mode (**PvP Duel** or **Co-op Boss Battle**), and Arena, then click **Create LAN Lobby & Invite Code**.
3. Open `http://localhost:3000` in **Tab 2**, click **🌐 LAN Battle Lobby → Join LAN Lobby**.
4. Your lobby appears automatically under **Localhost Lobbies (Auto-Detected)** — click **Join**.
5. Back in **Tab 1**, click **⚔️ START LAN BATTLE** to launch both players into the arena!

### Option B — Playing Across Devices on the Same Wi-Fi / LAN
1. On the host computer, run:
   ```bash
   npx serve .
   ```
   Note the **Network** address shown in the terminal (for example, `http://192.168.1.42:3000`).
2. **Host:** Open `http://localhost:3000` (or the Network URL), click **🌐 LAN Battle Lobby → Host LAN Lobby**, configure the arena & mode, and click **Create LAN Lobby & Invite Code**.
3. Click **📋 Copy** on the `AETHEL-OFFER-...` Invite Code and send it to your friend (via Discord, AirDrop, local chat, etc.).
4. **Friend (on another laptop/phone on the same Wi-Fi):** Open `http://192.168.1.42:3000`, click **🌐 LAN Battle Lobby → Join LAN Lobby**, paste the Invite Code, and click **Create Join Code**.
5. Friend clicks **📋 Copy** on the `AETHEL-ANS-...` Join Code and sends it back to the Host.
6. **Host:** Paste the Join Code into Step 2 and click **✅ Connect Player**. *(To add a 3rd or 4th player, click **+ Invite** and repeat!)*
7. Click **⚔️ START LAN BATTLE** — all connected players load into the arena together with real-time 3D avatars, HP bars, PvP hit detection, a live K/D scoreboard, and `T`-key chat.

> **LAN Tip:** If a friend on Wi-Fi can't open `http://<host-ip>:3000`, make sure both devices are on the same Wi-Fi network and allow port `3000` (Node.js) through your local firewall.

## Deploying to GitHub Pages

1. Push the contents of this folder to a GitHub repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, pick `main` and `/ (root)`, and click **Save**.
4. Your game will be live at `https://<your-username>.github.io/<repo-name>/`.

## License

Released under the [MIT License](LICENSE).
