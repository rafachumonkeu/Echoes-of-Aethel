/* ==============================================================================
   ECHOES OF AETHEL — MODULAR RPG SYSTEMS ENGINE (v8.0)
   Clean, decoupled modules coordinating:
   - Player & Progression (XP, leveling, classes, skill nodes, dodge/block/parry)
   - World & Atmosphere (weather states, ambient particles, faction & choice state)
   - Combat & Encounters (dodge roll, guard/block, timed parry window, boss phases)
   - Inventory & Crafting (field crafting recipes, equipment & enchantment helpers)
   - UI & Controller (gamepad/controller polling, accessibility & quest/RPG status)
   ============================================================================== */

(function () {
    'use strict';

    const RPG_STORAGE_KEY = 'echoesOfAethel.rpg.v8';

    const CHARACTER_CLASSES = {
        warden: {
            id: 'warden',
            name: 'Aethel Warden',
            role: 'Balanced Vanguard',
            hpMult: 1.15,
            staminaMult: 1.15,
            atkMult: 1.1,
            dodgeCost: 22,
            parryWindowMs: 280
        },
        bladeweaver: {
            id: 'bladeweaver',
            name: 'Veil Bladeweaver',
            role: 'Agile Striker & Duelist',
            hpMult: 0.95,
            staminaMult: 1.3,
            atkMult: 1.3,
            dodgeCost: 18,
            parryWindowMs: 320
        },
        ironclad: {
            id: 'ironclad',
            name: 'Cinder Ironclad',
            role: 'Heavy Guardian',
            hpMult: 1.35,
            staminaMult: 1.0,
            atkMult: 1.15,
            dodgeCost: 26,
            parryWindowMs: 250
        }
    };

    const SKILL_NODES = {
        swift_step: { id: 'swift_step', name: 'Swift Step', branch: 'Agility', cost: 1, desc: '-15% dodge stamina cost & smoother evasion.' },
        keen_parry: { id: 'keen_parry', name: 'Aether Riposte', branch: 'Combat', cost: 1, desc: '+60ms parry timing window & counter-strike bonus.' },
        vital_surge: { id: 'vital_surge', name: 'Vital Surge', branch: 'Vanguard', cost: 1, desc: '+15 Max HP per rank & faster stamina recovery.' },
        runic_craft: { id: 'runic_craft', name: 'Field Runecraft', branch: 'Artisan', cost: 1, desc: 'Craft potions, torches & Aether wardings on the road.' }
    };

    const CRAFTING_RECIPES = [
        { id: 'field_potion', name: 'Aether Tonic', cost: { shards: 1, plants: 2 }, grant: { potions: 1 }, desc: '1 Shard + 2 Plants -> 1 Health Potion' },
        { id: 'field_torch', name: 'Wayfinder Torch', cost: { ironOre: 1, plants: 1 }, grant: { torches: 2 }, desc: '1 Iron Ore + 1 Plant -> 2 Torches' },
        { id: 'field_rations', name: 'Traveler Rations', cost: { apples: 2, plants: 1 }, grant: { bread: 1 }, desc: '2 Apples + 1 Plant -> 1 Bread' }
    ];

    const WEATHER_TYPES = ['clear', 'mist', 'storm', 'aether_breeze'];

    class RpgSystemsEngine {
        constructor() {
            this.state = {
                level: 1,
                xp: 0,
                xpToNext: 100,
                skillPoints: 0,
                classId: 'warden',
                skills: { swift_step: 0, keen_parry: 0, vital_surge: 0, runic_craft: 0 },
                weather: 'clear',
                weatherTimer: 90,
                factions: { aethelhaven: 10, ashbourne: 0, frostfall: 0, spirehold: 0 },
                choices: {},
                blocking: false,
                parryUntilMs: 0,
                dodgeUntilMs: 0,
                dodgeCooldownUntilMs: 0,
                bossPhasesTriggered: {}
            };

            this.particlePoints = null;
            this.particlePositions = null;
            this.particleScene = null;
            this.hudEl = null;
            this.modalEl = null;
            this.lastGamepadActionMs = 0;

            this.loadState();
            this.buildUI();
            this.bindInputs();
        }

        loadState() {
            try {
                const raw = JSON.parse(localStorage.getItem(RPG_STORAGE_KEY) || 'null');
                if (raw && typeof raw === 'object') {
                    this.state.level = Math.max(1, parseInt(raw.level, 10) || 1);
                    this.state.xp = Math.max(0, parseInt(raw.xp, 10) || 0);
                    this.state.xpToNext = Math.max(50, parseInt(raw.xpToNext, 10) || (80 + this.state.level * 35));
                    this.state.skillPoints = Math.max(0, parseInt(raw.skillPoints, 10) || 0);
                    if (CHARACTER_CLASSES[raw.classId]) this.state.classId = raw.classId;
                    if (raw.skills && typeof raw.skills === 'object') {
                        Object.keys(this.state.skills).forEach((k) => {
                            this.state.skills[k] = Math.max(0, Math.min(3, parseInt(raw.skills[k], 10) || 0));
                        });
                    }
                    if (raw.factions && typeof raw.factions === 'object') {
                        Object.assign(this.state.factions, raw.factions);
                    }
                    if (raw.choices && typeof raw.choices === 'object') {
                        Object.assign(this.state.choices, raw.choices);
                    }
                    if (WEATHER_TYPES.includes(raw.weather)) this.state.weather = raw.weather;
                }
            } catch (e) {}
        }

        saveState() {
            try {
                localStorage.setItem(RPG_STORAGE_KEY, JSON.stringify({
                    level: this.state.level,
                    xp: this.state.xp,
                    xpToNext: this.state.xpToNext,
                    skillPoints: this.state.skillPoints,
                    classId: this.state.classId,
                    skills: this.state.skills,
                    factions: this.state.factions,
                    choices: this.state.choices,
                    weather: this.state.weather
                }));
            } catch (e) {}
        }

        getClassSpec() {
            return CHARACTER_CLASSES[this.state.classId] || CHARACTER_CLASSES.warden;
        }

        getCombatMultiplier() {
            const spec = this.getClassSpec();
            const powerBonus = 1 + (this.state.level - 1) * 0.06 + (this.state.skills.keen_parry || 0) * 0.05;
            return spec.atkMult * powerBonus;
        }

        grantXP(amount, reason = '') {
            const gain = Math.max(1, Math.round(Number(amount) || 0));
            this.state.xp += gain;
            let leveled = false;
            while (this.state.xp >= this.state.xpToNext) {
                this.state.xp -= this.state.xpToNext;
                this.state.level += 1;
                this.state.skillPoints += 1;
                this.state.xpToNext = Math.round(80 + this.state.level * 35);
                leveled = true;
                if (window.player) {
                    window.player.maxHp += 10;
                    window.player.hp = window.player.maxHp;
                    window.player.stamina = window.player.maxStamina;
                }
            }
            this.saveState();
            this.updateHUD();
            if (leveled && window.showMessage) {
                window.showMessage(`LEVEL UP! You reached Level ${this.state.level} (+1 Skill Point, +10 Max HP).`, 4200);
                if (window.audio && typeof window.audio.chime === 'function') window.audio.chime();
            } else if (reason && window.showMessage && gain >= 10) {
                window.showMessage(`+${gain} XP (${reason})`, 1600);
            }
        }

        setClass(classId) {
            if (!CHARACTER_CLASSES[classId]) return;
            this.state.classId = classId;
            this.saveState();
            this.updateHUD();
            this.renderModal();
            if (window.showMessage) {
                window.showMessage(`Class set to ${CHARACTER_CLASSES[classId].name}.`, 2400);
            }
        }

        unlockSkill(skillId) {
            const node = SKILL_NODES[skillId];
            if (!node) return;
            if (this.state.skillPoints < node.cost) {
                if (window.showMessage) window.showMessage('Not enough Skill Points.', 2000);
                return;
            }
            const cur = this.state.skills[skillId] || 0;
            if (cur >= 3) {
                if (window.showMessage) window.showMessage(`${node.name} is already at max rank (3).`, 2000);
                return;
            }
            this.state.skillPoints -= node.cost;
            this.state.skills[skillId] = cur + 1;
            if (skillId === 'vital_surge' && window.player) {
                window.player.maxHp += 15;
                window.player.hp = Math.min(window.player.maxHp, window.player.hp + 15);
            }
            this.saveState();
            this.updateHUD();
            this.renderModal();
            if (window.showMessage) window.showMessage(`Unlocked ${node.name} (Rank ${cur + 1}).`, 2400);
        }

        craftRecipe(recipeId) {
            const recipe = CRAFTING_RECIPES.find(r => r.id === recipeId);
            if (!recipe || !window.player?.inventory) return;
            const inv = window.player.inventory;
            for (const [k, need] of Object.entries(recipe.cost)) {
                if ((inv[k] || 0) < need) {
                    if (window.showMessage) window.showMessage(`Missing ${k} for ${recipe.name}.`, 2200);
                    return;
                }
            }
            for (const [k, need] of Object.entries(recipe.cost)) inv[k] -= need;
            for (const [k, add] of Object.entries(recipe.grant)) inv[k] = (inv[k] || 0) + add;
            if (typeof window.updateInventoryHUD === 'function') window.updateInventoryHUD();
            if (typeof window.saveGame === 'function') window.saveGame();
            this.grantXP(12, `Crafted ${recipe.name}`);
            this.renderModal();
        }

        triggerDodge() {
            if (!window.player || !window.camera) return;
            const now = performance.now();
            if (now < this.state.dodgeCooldownUntilMs || now < this.state.dodgeUntilMs) return;
            const spec = this.getClassSpec();
            const swiftRank = this.state.skills.swift_step || 0;
            const cost = Math.max(8, Math.round(spec.dodgeCost * Math.max(0.55, 1 - swiftRank * 0.15)));
            if ((window.player.stamina || 0) < cost) {
                if (window.showMessage) window.showMessage('Not enough stamina to dodge.', 1400);
                return;
            }
            window.player.stamina = Math.max(0, window.player.stamina - cost);
            this.state.dodgeUntilMs = now + 340;
            this.state.dodgeCooldownUntilMs = now + 750;
            window.player.invulnerable = Math.max(window.player.invulnerable || 0, (window.clock ? window.clock.getElapsedTime() : 0) + 0.36);

            const dir = new window.THREE.Vector3();
            window.camera.getWorldDirection(dir);
            dir.y = 0;
            if (dir.lengthSq() > 0.0001) dir.normalize();
            window.player.x += dir.x * 3.4;
            window.player.z += dir.z * 3.4;
            window.camera.position.x = window.player.x;
            window.camera.position.z = window.player.z;
            if (window.showMessage) window.showMessage('Dodge roll!', 900);
        }

        setBlocking(isBlocking) {
            const active = !!isBlocking;
            if (active && !this.state.blocking) {
                const parryBonus = (this.state.skills.keen_parry || 0) * 60;
                this.state.parryUntilMs = performance.now() + this.getClassSpec().parryWindowMs + parryBonus;
            }
            this.state.blocking = active;
            this.updateHUD();
        }

        modifyIncomingDamage(rawDamage) {
            const dmg = Math.max(1, Number(rawDamage) || 1);
            const now = performance.now();
            if (now < this.state.dodgeUntilMs) return 0;
            if (this.state.blocking) {
                if (now <= this.state.parryUntilMs) {
                    this.grantXP(10, 'Parry');
                    if (window.showMessage) window.showMessage('PARRY! Attack deflected.', 1400);
                    return 0;
                }
                if ((window.player?.stamina || 0) >= 8) {
                    window.player.stamina = Math.max(0, window.player.stamina - 8);
                    return Math.max(1, Math.round(dmg * 0.35));
                }
            }
            return dmg;
        }

        recordFactionStanding(factionId, delta, choiceLabel = '') {
            if (!factionId || !Object.prototype.hasOwnProperty.call(this.state.factions, factionId)) return;
            this.state.factions[factionId] = Math.max(-100, Math.min(100, (this.state.factions[factionId] || 0) + delta));
            if (choiceLabel) {
                this.state.choices[choiceLabel] = { faction: factionId, delta, at: Date.now() };
            }
            this.saveState();
            this.updateHUD();
        }

        updateWeatherAndBosses(dt) {
            this.state.weatherTimer -= dt;
            if (this.state.weatherTimer <= 0) {
                const idx = WEATHER_TYPES.indexOf(this.state.weather);
                this.state.weather = WEATHER_TYPES[(idx + 1) % WEATHER_TYPES.length];
                this.state.weatherTimer = 75 + Math.random() * 45;
                this.saveState();
                this.updateHUD();
            }

            // Boss phase transitions when boss HP drops below 50%
            if (Array.isArray(window.enemies)) {
                window.enemies.forEach((enemy, i) => {
                    if (!enemy || !enemy.active || !enemy.maxHp) return;
                    const isBoss = enemy.isBoss || enemy.type === 'boss' || enemy.type === 'colossus' || enemy.type === 'void_weaver' || enemy.type === 'chronos' || enemy.type === 'ember_weaver' || enemy.type === 'colossus_prime';
                    if (!isBoss) return;
                    const key = enemy.id || `${enemy.type}_${i}`;
                    if (!this.state.bossPhasesTriggered[key] && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
                        this.state.bossPhasesTriggered[key] = true;
                        enemy.speed = (enemy.speed || 5) * 1.25;
                        enemy.damage = (enemy.damage || 10) * 1.2;
                        if (window.showMessage) {
                            window.showMessage(`BOSS PHASE II: ${enemy.name || enemy.type.toUpperCase()} grows relentless!`, 3200);
                        }
                    }
                });
            }

            this.updateAmbientParticles(dt);
            this.pollGamepad(dt);
        }

        updateAmbientParticles(dt) {
            const THREE = window.THREE;
            const activeScene = typeof window.getActiveScene === 'function' ? window.getActiveScene() : window.scene;
            if (!THREE || !activeScene || !window.camera) return;

            if (!this.particlePoints) {
                const count = 180;
                this.particlePositions = new Float32Array(count * 3);
                for (let i = 0; i < count; i++) {
                    this.particlePositions[i * 3] = (Math.random() - 0.5) * 60;
                    this.particlePositions[i * 3 + 1] = Math.random() * 20;
                    this.particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
                }
                const geo = new THREE.BufferGeometry();
                geo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
                const mat = new THREE.PointsMaterial({
                    color: 0x9cecf4,
                    size: 0.24,
                    transparent: true,
                    opacity: 0.55,
                    depthWrite: false
                });
                this.particlePoints = new THREE.Points(geo, mat);
                this.particlePoints.frustumCulled = false;
            }

            if (this.particleScene !== activeScene) {
                if (this.particlePoints.parent) this.particlePoints.parent.remove(this.particlePoints);
                activeScene.add(this.particlePoints);
                this.particleScene = activeScene;
            }

            const w = this.state.weather;
            const show = window.gameStarted && (w === 'mist' || w === 'storm' || w === 'aether_breeze');
            this.particlePoints.visible = show;
            if (!show) return;

            const mat = this.particlePoints.material;
            if (w === 'storm') { mat.color.setHex(0xb0bec5); mat.size = 0.22; }
            else if (w === 'aether_breeze') { mat.color.setHex(0x80deea); mat.size = 0.28; }
            else { mat.color.setHex(0xd0e8f0); mat.size = 0.34; }

            const cx = window.camera.position.x;
            const cy = window.camera.position.y;
            const cz = window.camera.position.z;
            const fallSpeed = w === 'storm' ? 18 : 2.2;
            const driftX = w === 'aether_breeze' ? 3.5 : (w === 'storm' ? 5.0 : 0.8);

            for (let i = 0; i < this.particlePositions.length; i += 3) {
                this.particlePositions[i] += driftX * dt;
                this.particlePositions[i + 1] -= fallSpeed * dt;
                this.particlePositions[i + 2] += Math.sin((i + performance.now() * 0.001) * 0.5) * dt;

                if (this.particlePositions[i + 1] < -4 || Math.abs(this.particlePositions[i]) > 35) {
                    this.particlePositions[i] = (Math.random() - 0.5) * 60;
                    this.particlePositions[i + 1] = 14 + Math.random() * 8;
                    this.particlePositions[i + 2] = (Math.random() - 0.5) * 60;
                }
            }
            this.particlePoints.position.set(cx, cy - 4, cz);
            this.particlePoints.geometry.attributes.position.needsUpdate = true;
        }

        pollGamepad(dt) {
            if (!navigator.getGamepads || !window.gameStarted || !window.camera) return;
            const pads = navigator.getGamepads();
            const pad = pads && pads[0];
            if (!pad) return;

            const deadzone = 0.22;
            const lx = Math.abs(pad.axes[0] || 0) > deadzone ? pad.axes[0] : 0;
            const ly = Math.abs(pad.axes[1] || 0) > deadzone ? pad.axes[1] : 0;
            const rx = Math.abs(pad.axes[2] || 0) > deadzone ? pad.axes[2] : 0;
            const ry = Math.abs(pad.axes[3] || 0) > deadzone ? pad.axes[3] : 0;

            if (window.keys) {
                window.keys.a = lx < -0.25;
                window.keys.d = lx > 0.25;
                window.keys.w = ly < -0.25;
                window.keys.s = ly > 0.25;
                window.keys.space = !!pad.buttons[0]?.pressed;
            }

            if ((rx !== 0 || ry !== 0) && window.THREE) {
                const euler = new window.THREE.Euler(0, 0, 0, 'YXZ');
                euler.setFromQuaternion(window.camera.quaternion, 'YXZ');
                euler.y -= rx * 2.1 * dt;
                euler.x = Math.max(-1.45, Math.min(1.45, euler.x - ry * 1.8 * dt));
                euler.z = 0;
                window.camera.quaternion.setFromEuler(euler);
            }

            const now = performance.now();
            if (now - this.lastGamepadActionMs > 240) {
                if (pad.buttons[2]?.pressed || pad.buttons[5]?.pressed) {
                    this.lastGamepadActionMs = now;
                    if (typeof window.performPrimaryAction === 'function') window.performPrimaryAction(0);
                } else if (pad.buttons[1]?.pressed) {
                    this.lastGamepadActionMs = now;
                    this.triggerDodge();
                } else if (pad.buttons[4]?.pressed) {
                    this.lastGamepadActionMs = now;
                    this.setBlocking(!this.state.blocking);
                }
            }
        }

        buildUI() {
            if (document.getElementById('rpg-status-hud')) return;

            const hud = document.createElement('div');
            hud.id = 'rpg-status-hud';
            hud.style.cssText = `
                position: fixed; left: 22px; top: 56px; z-index: 15;
                padding: 8px 12px; border-radius: 8px;
                background: rgba(5, 14, 24, 0.78); border: 1px solid rgba(140, 236, 244, 0.35);
                color: #e0f7fa; font-family: 'Segoe UI', Tahoma, sans-serif; font-size: 11.5px;
                pointer-events: auto; cursor: pointer; backdrop-filter: blur(6px);
                box-shadow: 0 6px 20px rgba(0,0,0,0.35);
            `;
            hud.title = 'Click or press K to open Character, Skills & Crafting';
            hud.addEventListener('click', () => this.toggleModal());
            document.body.appendChild(hud);
            this.hudEl = hud;

            const modal = document.createElement('div');
            modal.id = 'rpg-character-modal';
            modal.style.cssText = `
                position: fixed; inset: 0; z-index: 90; display: none;
                align-items: center; justify-content: center; padding: 18px;
                background: rgba(2, 8, 16, 0.86); backdrop-filter: blur(8px);
                color: #e0f7fa; font-family: 'Segoe UI', Tahoma, sans-serif;
                pointer-events: auto; box-sizing: border-box;
            `;
            modal.innerHTML = `
                <div style="
                    width: min(760px, 95vw); max-height: 88vh; overflow-y: auto;
                    background: linear-gradient(150deg, rgba(8,23,36,0.98), rgba(13,12,26,0.98));
                    border: 1.5px solid rgba(140,236,244,0.55); border-radius: 12px;
                    padding: 22px; box-sizing: border-box; display: flex; flex-direction: column; gap: 16px;
                ">
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(140,236,244,0.22); padding-bottom:10px;">
                        <div>
                            <h2 style="margin:0; color:#8cecf4; font-size:20px; letter-spacing:2px;">CHARACTER · SKILLS · CRAFTING</h2>
                            <div id="rpg-modal-subtitle" style="font-size:12px; color:#9ebbc2; margin-top:3px;"></div>
                        </div>
                        <button type="button" id="rpg-modal-close" class="inventory-btn">Close (K)</button>
                    </div>
                    <div id="rpg-modal-body" style="display:flex; flex-direction:column; gap:14px;"></div>
                </div>
            `;
            document.body.appendChild(modal);
            this.modalEl = modal;

            document.getElementById('rpg-modal-close').addEventListener('click', () => this.toggleModal(false));
            this.updateHUD();
        }

        toggleModal(forceState) {
            if (!this.modalEl) return;
            const next = typeof forceState === 'boolean' ? forceState : (this.modalEl.style.display !== 'flex');
            this.modalEl.style.display = next ? 'flex' : 'none';
            if (next) {
                if (window.controls && window.controls.isLocked) {
                    try { window.controls.unlock(); } catch (e) {}
                }
                this.renderModal();
            } else if (window.gameStarted && !window.touchMode && window.controls) {
                try { window.controls.lock(); } catch (e) {}
            }
        }

        renderModal() {
            const body = document.getElementById('rpg-modal-body');
            const sub = document.getElementById('rpg-modal-subtitle');
            if (!body || !sub) return;

            const spec = this.getClassSpec();
            sub.textContent = `Level ${this.state.level} · XP ${this.state.xp}/${this.state.xpToNext} · Skill Points: ${this.state.skillPoints} · Weather: ${this.state.weather.replace('_', ' ')}`;

            const classButtons = Object.values(CHARACTER_CLASSES).map((c) => {
                const active = c.id === this.state.classId;
                return `<button type="button" class="inventory-btn rpg-set-class" data-class="${c.id}" style="border-color:${active ? '#ffd783' : 'rgba(140,236,244,0.35)'}; color:${active ? '#ffd783' : '#e0f7fa'};">
                    <strong>${c.name}</strong><br><span style="font-size:11px; color:#9ebbc2;">${c.role}</span>
                </button>`;
            }).join('');

            const skillCards = Object.values(SKILL_NODES).map((n) => {
                const rank = this.state.skills[n.id] || 0;
                return `<div style="padding:10px 12px; border:1px solid rgba(140,236,244,0.22); border-radius:8px; background:rgba(4,12,20,0.55); display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <div>
                        <strong style="color:#ffd783;">${n.name}</strong> <span style="color:#80deea;">(Rank ${rank}/3 · ${n.branch})</span>
                        <div style="font-size:11.5px; color:#b5d0d7; margin-top:2px;">${n.desc}</div>
                    </div>
                    <button type="button" class="inventory-btn rpg-buy-skill" data-skill="${n.id}" ${this.state.skillPoints <= 0 || rank >= 3 ? 'disabled' : ''}>+1</button>
                </div>`;
            }).join('');

            const recipeCards = CRAFTING_RECIPES.map((r) => {
                return `<div style="padding:10px 12px; border:1px solid rgba(255,215,131,0.22); border-radius:8px; background:rgba(4,12,20,0.55); display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <div>
                        <strong style="color:#ffd783;">${r.name}</strong>
                        <div style="font-size:11.5px; color:#b5d0d7; margin-top:2px;">${r.desc}</div>
                    </div>
                    <button type="button" class="inventory-btn rpg-craft-btn" data-recipe="${r.id}">Craft</button>
                </div>`;
            }).join('');

            const f = this.state.factions;
            body.innerHTML = `
                <div>
                    <h3 style="margin:0 0 8px; color:#ffd783; font-size:14px;">Character Class</h3>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px;">${classButtons}</div>
                </div>
                <div>
                    <h3 style="margin:0 0 8px; color:#ffd783; font-size:14px;">Skill Tree</h3>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:8px;">${skillCards}</div>
                </div>
                <div>
                    <h3 style="margin:0 0 8px; color:#ffd783; font-size:14px;">Field Crafting</h3>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:8px;">${recipeCards}</div>
                </div>
                <div style="font-size:12px; color:#9ebbc2; padding-top:6px; border-top:1px solid rgba(140,236,244,0.16);">
                    Factions · Aethelhaven: <strong>${f.aethelhaven}</strong> · Ashbourne: <strong>${f.ashbourne}</strong> · Frostfall: <strong>${f.frostfall}</strong> · Spirehold: <strong>${f.spirehold}</strong>
                </div>
            `;

            body.querySelectorAll('.rpg-set-class').forEach((btn) => {
                btn.addEventListener('click', () => this.setClass(btn.dataset.class));
            });
            body.querySelectorAll('.rpg-buy-skill').forEach((btn) => {
                btn.addEventListener('click', () => this.unlockSkill(btn.dataset.skill));
            });
            body.querySelectorAll('.rpg-craft-btn').forEach((btn) => {
                btn.addEventListener('click', () => this.craftRecipe(btn.dataset.recipe));
            });
        }

        updateHUD() {
            if (!this.hudEl) return;
            const spec = this.getClassSpec();
            const weatherLabel = this.state.weather.replace('_', ' ').toUpperCase();
            const guardBadge = this.state.blocking ? ' · GUARD' : '';
            this.hudEl.innerHTML = `Lv.${this.state.level} · <strong style="color:#ffd783;">${spec.name}</strong> · XP ${this.state.xp}/${this.state.xpToNext}${this.state.skillPoints > 0 ? ` · <span style="color:#69f0ae;">+${this.state.skillPoints} SP</span>` : ''} · ${weatherLabel}${guardBadge}`;
        }

        bindInputs() {
            window.addEventListener('keydown', (e) => {
                if (!window.gameStarted) return;
                const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
                if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

                if (e.code === 'KeyK' && !e.repeat) {
                    e.preventDefault();
                    this.toggleModal();
                } else if (e.code === 'ShiftLeft' && window.player?.onGround && !e.repeat) {
                    // Ground Shift performs a quick dodge roll while mid-air Shift still glides
                    this.triggerDodge();
                } else if (e.code === 'KeyB' && !e.repeat) {
                    this.setBlocking(true);
                }
            });

            window.addEventListener('keyup', (e) => {
                if (e.code === 'KeyB') {
                    this.setBlocking(false);
                }
            });
        }
    }

    const rpgEngine = new RpgSystemsEngine();
    window.rpgSystems = rpgEngine;
})();
