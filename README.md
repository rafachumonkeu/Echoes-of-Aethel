# Echoes of Aethel — The Shattered Veil & Ashen Realm

A 3D open-world browser RPG built with **Three.js** and vanilla JavaScript. Explore a 10 km seamless overworld plus multiple realms (Twilight Citadel, Shattered Nexus, Ashen Realm, Abyssal Depths, Shrines, and Part 2 & Part 3 expansion realms), complete over 280 chapters of quests, tame horses, adopt pets, build homesteads, enchant weapons and armor, and battle towering bosses — completely **ad-free** and ready for **GitHub Pages**.

## Features

- **4 Game Modes:** Quest Game (Easy / Medium / Hard), God Simulator, Training Grounds, and Battle Mode.
- **Massive Multi-Realm World:** Whispering Steppes, Sunken Spires, Luminescent Caldera, Drowned Marsh, Frostreach Peaks, Golden Isle, Abyssal Depths, Twilight Citadel, Shattered Nexus, Ashen Realm, and 6 Part 2 & Part 3 realms.
- **Combat & Progression:** Sword, Blade of Aethel, Bow, Rune of Binding, Aether Pistol, weapon fusion, enchanting, armor crafting/durability/repair, and boss encounters.
- **Living World:** Dynamic day/night cycle, volumetric 3D clouds, procedural dynamic BGM & SFX synthesizer, villagers with voice synthesis and typewriter dialogue, stables, pet kennels, farming, and homestead building.
- **Desktop & Mobile Ready:** Full Pointer Lock FPS controls on desktop, plus on-screen joystick, touch look drag, quick weapon bar, and auto-attack toggle on mobile/tablet (`?touch=1` forces touch UI).
- **11 Languages & Settings (`O`):** English, Chinese, Hindi, Spanish, Arabic, Hebrew, French, Bengali, Portuguese, Indonesian, and Urdu, plus Master/Music/SFX volume and camera sensitivity controls.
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
| Settings & Language | `O` | ⚙️ Settings button |
| Help Guide | `H` | `?` |

## Running Locally

Because `index.html` uses ES Modules (`<script type="module">`), serve the folder with any static HTTP server rather than opening it via `file://`:

```bash
# Using Python 3
python3 -m http.server 8000

# Or using Node.js
npx serve .
```

Then open `http://localhost:8000` in your browser.

## Deploying to GitHub Pages

1. Push the contents of this folder to a GitHub repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, pick `main` and `/ (root)`, and click **Save**.
4. Your game will be live at `https://<your-username>.github.io/<repo-name>/`.

## License

Released under the [MIT License](LICENSE).
