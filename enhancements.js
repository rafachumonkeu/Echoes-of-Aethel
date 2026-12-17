/* ==============================================================================
   ECHOES OF AETHEL — MASTER ENHANCEMENT ENGINE (Ad-Free / GitHub Edition)
   - Dynamic Procedural Background Music & Sound Engine
   - Advanced Mobile Touch Controls & Analog Joystick
   - Character Talk: Typewriter Dialogue, Voice Blips, Portraits & Speech Bubbles
   - Graphics & Animations: Floating Combat Text, 3D Volumetric Clouds, Screen Shake
   - Quest Compass HUD, 11-Language Settings & Ad-Free Revive System
   ============================================================================== */

(function() {
    'use strict';

    // --------------------------------------------------------------------------
    // 0. GLOBAL EXTENSION STATE & INITIALIZATION
    // --------------------------------------------------------------------------
    let bgmEngine = null;
    let cloudEngine = null;
    let combatTextEngine = null;
    let mobileControlsEngine = null;
    let dialogueEnhancer = null;
    let reviveEngine = null;

    // Helper: Wait until the Three.js game module exports its handles to window
    function whenGameReady(callback) {
        if (window.THREE && window.camera && window.player && window.audio) {
            callback();
        } else {
            const check = setInterval(() => {
                if (window.THREE && window.camera && window.player && window.audio) {
                    clearInterval(check);
                    callback();
                }
            }, 50);
        }
    }

    // --------------------------------------------------------------------------
    // 1. AD-FREE REVIVE & RESPAWN SYSTEM
    // --------------------------------------------------------------------------
    class ReviveManager {
        constructor() {
            this.setupReviveModal();
        }

        setupReviveModal() {
            let modal = document.getElementById('revive-modal');
            if (modal) return;

            modal = document.createElement('div');
            modal.id = 'revive-modal';
            modal.style.cssText = `
                position: fixed; inset: 0; z-index: 999999; display: none;
                align-items: center; justify-content: center; padding: 20px;
                background: rgba(2, 6, 12, 0.88); backdrop-filter: blur(8px);
                color: #e0f7fa; font-family: 'Segoe UI', Tahoma, sans-serif;
                cursor: default; pointer-events: auto;
            `;

            modal.innerHTML = `
                <div style="
                    width: min(440px, 94vw); padding: 28px; box-sizing: border-box;
                    background: linear-gradient(145deg, rgba(10,28,42,0.98), rgba(15,12,28,0.98));
                    border: 2px solid #80deea; border-radius: 12px; text-align: center;
                    box-shadow: 0 16px 50px rgba(0,0,0,0.8), 0 0 30px rgba(0,229,255,0.2);
                    cursor: default; pointer-events: auto;
                ">
                    <div style="font-size: 42px; margin-bottom: 8px;">💀</div>
                    <h2 style="margin: 0 0 10px; color: #ff8a80; font-size: 24px; letter-spacing: 2px;">FALLEN IN BATTLE</h2>
                    <p style="color: #c4dce3; font-size: 14px; line-height: 1.6; margin-bottom: 22px;">
                        The veil grows thin, but ancient magic can restore you right where you stand with full vitality and an invulnerability shield!
                    </p>
                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        <button id="revive-spot-btn" style="
                            padding: 14px 20px; font-size: 16px; font-weight: bold;
                            color: #051017; background: linear-gradient(90deg, #ffd783, #00e5ff);
                            border: none; border-radius: 6px; cursor: pointer; letter-spacing: 1px;
                            box-shadow: 0 4px 18px rgba(0,229,255,0.4); transition: transform 0.15s;
                        ">✨ REVIVE ON SPOT</button>
                        <button id="respawn-town-btn" style="
                            padding: 12px 20px; font-size: 14px;
                            color: #b0bec5; background: rgba(255,255,255,0.06);
                            border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; cursor: pointer;
                        ">Respawn at Aethelhaven Town</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            document.getElementById('revive-spot-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                window.reviveModalActive = false;
                modal.style.display = 'none';
                if (window.player) {
                    window.player.hp = window.player.maxHp;
                    window.player.stamina = window.player.maxStamina;
                    const clock = window.getClock ? window.getClock() : null;
                    window.player.invulnerable = clock ? clock.getElapsedTime() + 5.0 : 5.0;
                    const hFill = document.getElementById('health-fill');
                    if (hFill) hFill.style.width = '100%';
                    if (window.audio && typeof window.audio.chime === 'function') window.audio.chime();
                    if (window.showMessage) window.showMessage('✨ REVIVED! You stand reborn with an invulnerability shield!');
                    if (!window.touchMode && window.controls && typeof window.controls.lock === 'function') {
                        setTimeout(() => { try { window.controls.lock(); } catch(err) {} }, 100);
                    }
                }
            });

            document.getElementById('respawn-town-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                window.reviveModalActive = false;
                modal.style.display = 'none';
                if (typeof window.respawnPlayer === 'function') window.respawnPlayer(true);
                if (!window.touchMode && window.controls && typeof window.controls.lock === 'function') {
                    setTimeout(() => { try { window.controls.lock(); } catch(err) {} }, 100);
                }
            });
        }

        promptRevive() {
            const modal = document.getElementById('revive-modal');
            if (modal) {
                window.reviveModalActive = true;
                modal.style.display = 'flex';
                if (document.exitPointerLock) {
                    try { document.exitPointerLock(); } catch(e) {}
                }
                if (window.controls && typeof window.controls.unlock === 'function') {
                    try { window.controls.unlock(); } catch(e) {}
                }
                return true;
            }
            return false;
        }
    }

    // --------------------------------------------------------------------------
    // 2. 128-BAR SYMPHONIC MUSIC ENGINE & FORMANT CHARACTER VOICE SYNTHESIZER
    // --------------------------------------------------------------------------
    class SymphonicMusicEngine {
        constructor() {
            this.ctx = null;
            this.master = null;
            this.musicBus = null;
            this.musicGain = null;
            this.sfxGain = null;
            this.voiceGain = null;
            this.compressor = null;
            this.reverbSend = null;
            this.delaySend = null;
            this.noiseBuffer = null;
            this.windGain = null;
            this.windFilter = null;

            this.enabled = localStorage.getItem('aethel_music_enabled') !== 'false';
            this.currentTheme = 'peaceful';
            this.targetTheme = 'peaceful';
            this.footstepTimer = 0;

            // 128-bar high-precision lookahead scheduler (128 bars * 8 eighth-notes = 1024 steps)
            this.totalBars = 128;
            this.stepsPerBar = 8;
            this.currentStep = 0;
            this.nextNoteTime = 0;
            this.schedulerTimer = null;

            this.movementNames = [
                'I · Dawn Over Whispering Steppes',
                'II · The Wanderer’s Road',
                'III · Hearth & Lanterns',
                'IV · Ruins of the Veil',
                'V · The Rising Wind',
                'VI · Ascent to the Golden Isle',
                'VII · Twilight Reflection',
                'VIII · Starlight & Resolution'
            ];

            // 128-bar harmonic & melodic blueprint (8 movements x 16 bars)
            // Scale degrees in natural minor / Dorian / relative major (0=D, 1=E, 2=F, 3=G, 4=A, 5=Bb/B, 6=C)
            this.movements = [
                // Movement I (Bars 1-16): Sparse, wistful felt piano & harp dawn
                {
                    chords: [
                        [0,2,4,6], [0,2,4,6], [5,0,2,4], [5,0,2,4],
                        [2,4,6,1], [2,4,6,1], [6,1,3,5], [4,6,1,3],
                        [0,2,4,6], [3,5,0,2], [5,0,2,4], [2,4,6,1],
                        [3,5,0,2], [0,2,4,6], [6,1,3,5], [4,6,1,3]
                    ],
                    melody: [
                        [4,-1,-1,6, 4,-1,2,-1], [0,-1,-1,-1, 2,-1,4,-1],
                        [5,-1,-1,4, 2,-1,0,-1], [4,-1,-1,-1, -1,-1,2,-1],
                        [6,-1,-1,7, 6,-1,4,-1], [2,-1,-1,-1, 4,-1,6,-1],
                        [5,-1,4,-1, 3,-1,2,-1], [4,-1,-1,-1, -1,-1,-1,-1],
                        [7,-1,-1,6, 4,-1,2,-1], [3,-1,-1,4, 5,-1,4,-1],
                        [2,-1,-1,0, 2,-1,4,-1], [6,-1,-1,-1, 4,-1,2,-1],
                        [3,-1,4,-1, 5,-1,7,-1], [4,-1,-1,2, 0,-1,-1,-1],
                        [6,-1,5,-1, 4,-1,2,-1], [4,-1,-1,-1, -1,-1,-1,-1]
                    ],
                    instruments: { piano: true, harp: true, strings: 0.45, flute: 0.65, horn: 0, bells: 0.35, perc: 0 }
                },
                // Movement II (Bars 17-32): Lyrical flute & warm strings over walking cello
                {
                    chords: [
                        [0,2,4,7], [6,1,3,6], [5,0,2,5], [2,4,6,9],
                        [3,5,0,4], [0,2,4,7], [5,0,2,5], [4,6,1,4],
                        [0,2,4,7], [2,4,6,9], [6,1,3,6], [3,5,0,4],
                        [5,0,2,5], [6,1,3,6], [0,2,4,7], [4,6,1,4]
                    ],
                    melody: [
                        [7,-1,6,4, 7,-1,9,-1], [6,-1,4,3, 6,-1,-1,-1],
                        [5,-1,4,2, 5,-1,7,-1], [4,-1,2,4, 6,-1,-1,-1],
                        [7,-1,8,7, 5,-1,3,-1], [4,-1,6,4, 2,-1,0,-1],
                        [2,-1,4,5, 4,-1,2,-1], [4,-1,-1,-1, 6,-1,7,-1],
                        [9,-1,7,6, 7,-1,4,-1], [6,-1,7,9, 11,-1,-1,-1],
                        [10,-1,9,6, 8,-1,6,-1], [7,-1,5,3, 5,-1,4,-1],
                        [2,-1,4,5, 7,-1,5,-1], [6,-1,8,6, 4,-1,3,-1],
                        [4,-1,6,7, 4,-1,2,-1], [4,-1,-1,-1, -1,-1,-1,-1]
                    ],
                    instruments: { piano: true, harp: true, strings: 0.78, flute: 0.92, horn: 0.25, bells: 0.25, perc: 0.35 }
                },
                // Movement III (Bars 33-48): Warm relative-major lift (Hearth & Lanterns)
                {
                    chords: [
                        [2,4,6,9], [6,1,3,6], [0,2,4,7], [5,0,2,5],
                        [2,4,6,9], [3,5,0,4], [6,1,3,6], [6,1,3,5],
                        [2,4,6,9], [4,6,1,4], [5,0,2,5], [2,4,6,9],
                        [3,5,0,4], [6,1,3,6], [2,4,6,9], [2,4,6,9]
                    ],
                    melody: [
                        [9,-1,6,9, 11,-1,9,-1], [8,-1,6,4, 6,-1,-1,-1],
                        [7,-1,4,7, 9,-1,7,-1], [5,-1,4,2, 4,-1,-1,-1],
                        [6,-1,9,11, 13,-1,11,-1], [10,-1,9,7, 5,-1,7,-1],
                        [6,-1,8,10, 8,-1,6,-1], [6,-1,-1,-1, 4,-1,6,-1],
                        [9,-1,11,9, 6,-1,9,-1], [8,-1,6,4, 8,-1,-1,-1],
                        [7,-1,5,4, 2,-1,5,-1], [6,-1,9,11, 9,-1,-1,-1],
                        [7,-1,9,10, 7,-1,5,-1], [6,-1,4,6, 8,-1,6,-1],
                        [9,-1,6,4, 6,-1,9,-1], [9,-1,-1,-1, -1,-1,-1,-1]
                    ],
                    instruments: { piano: true, harp: true, strings: 0.85, flute: 0.95, horn: 0.35, bells: 0.45, perc: 0.45 }
                },
                // Movement IV (Bars 49-64): Mysterious Dorian ruins, echoing bells & flute
                {
                    chords: [
                        [0,2,4,7], [3,5,0,3], [0,2,4,7], [6,1,3,6],
                        [5,0,2,5], [3,5,0,3], [4,6,1,4], [4,6,1,4],
                        [0,2,4,7], [5,0,2,5], [3,5,0,3], [6,1,3,6],
                        [0,2,4,7], [4,6,1,4], [5,0,2,5], [4,6,1,4]
                    ],
                    melody: [
                        [7,-1,-1,-1, 6,-1,4,-1], [3,-1,-1,5, 3,-1,-1,-1],
                        [4,-1,-1,-1, 7,-1,9,-1], [6,-1,-1,4, 3,-1,-1,-1],
                        [5,-1,4,-1, 2,-1,0,-1], [3,-1,-1,5, 7,-1,-1,-1],
                        [8,-1,-1,6, 4,-1,3,-1], [4,-1,-1,-1, -1,-1,-1,-1],
                        [11,-1,-1,9, 7,-1,4,-1], [5,-1,-1,7, 5,-1,2,-1],
                        [3,-1,5,-1, 7,-1,5,-1], [6,-1,-1,4, 6,-1,-1,-1],
                        [7,-1,-1,9, 7,-1,4,-1], [4,-1,6,-1, 8,-1,6,-1],
                        [5,-1,-1,4, 2,-1,4,-1], [4,-1,-1,-1, -1,-1,-1,-1]
                    ],
                    instruments: { piano: true, harp: true, strings: 0.65, flute: 0.72, horn: 0.15, bells: 0.82, perc: 0.15 }
                },
                // Movement V (Bars 65-80): Heroic build-up with French horns & rolling taiko
                {
                    chords: [
                        [0,2,4,7], [5,0,2,5], [6,1,3,6], [0,2,4,7],
                        [5,0,2,5], [2,4,6,9], [3,5,0,4], [4,6,1,4],
                        [0,2,4,7], [6,1,3,6], [5,0,2,5], [2,4,6,9],
                        [3,5,0,4], [5,0,2,5], [6,1,3,6], [4,6,1,4]
                    ],
                    melody: [
                        [4,-1,4,6, 7,-1,9,-1], [7,-1,5,4, 5,-1,-1,-1],
                        [6,-1,6,8, 10,-1,8,-1], [7,-1,-1,6, 4,-1,-1,-1],
                        [5,-1,7,9, 7,-1,5,-1], [6,-1,9,11, 9,-1,6,-1],
                        [7,-1,10,9, 7,-1,5,-1], [8,-1,-1,-1, 6,-1,4,-1],
                        [7,-1,9,11, 11,-1,9,-1], [10,-1,8,6, 8,-1,-1,-1],
                        [9,-1,7,5, 7,-1,9,-1], [11,-1,9,6, 9,-1,-1,-1],
                        [10,-1,9,7, 5,-1,7,-1], [9,-1,7,5, 4,-1,5,-1],
                        [6,-1,8,10, 11,-1,10,-1], [11,-1,-1,-1, 9,-1,8,-1]
                    ],
                    instruments: { piano: true, harp: true, strings: 0.92, flute: 0.85, horn: 0.85, bells: 0.3, perc: 0.75 }
                },
                // Movement VI (Bars 81-96): Soaring Orchestral Climax (Ascent to the Golden Isle)
                {
                    chords: [
                        [2,4,6,9], [6,1,3,6], [0,2,4,7], [5,0,2,5],
                        [2,4,6,9], [6,1,3,6], [3,5,0,4], [4,6,1,4],
                        [5,0,2,5], [2,4,6,9], [6,1,3,6], [0,2,4,7],
                        [3,5,0,4], [5,0,2,5], [6,1,3,6], [2,4,6,9]
                    ],
                    melody: [
                        [13,-1,11,9, 13,-1,14,-1], [13,-1,10,8, 10,-1,-1,-1],
                        [11,-1,9,7, 11,-1,13,-1], [12,-1,9,7, 9,-1,-1,-1],
                        [13,-1,14,16, 14,-1,13,-1], [13,-1,11,10, 8,-1,10,-1],
                        [10,-1,12,10, 9,-1,7,-1], [8,-1,-1,10, 11,-1,-1,-1],
                        [12,-1,11,9, 12,-1,14,-1], [13,-1,11,9, 13,-1,-1,-1],
                        [15,-1,13,10, 13,-1,11,-1], [11,-1,9,7, 11,-1,-1,-1],
                        [10,-1,12,14, 12,-1,10,-1], [12,-1,11,9, 7,-1,9,-1],
                        [10,-1,11,13, 13,-1,11,-1], [13,-1,-1,-1, -1,-1,-1,-1]
                    ],
                    instruments: { piano: true, harp: true, strings: 1.0, flute: 1.0, horn: 1.0, bells: 0.65, perc: 0.88 }
                },
                // Movement VII (Bars 97-112): Tender, emotional piano & cello Twilight Reflection
                {
                    chords: [
                        [5,0,2,5], [2,4,6,9], [0,2,4,7], [6,1,3,6],
                        [3,5,0,4], [5,0,2,5], [0,2,4,7], [4,6,1,4],
                        [5,0,2,5], [6,1,3,6], [0,2,4,7], [3,5,0,4],
                        [5,0,2,5], [4,6,1,4], [0,2,4,7], [0,2,4,7]
                    ],
                    melody: [
                        [9,-1,-1,7, 5,-1,4,-1], [6,-1,-1,-1, 4,-1,2,-1],
                        [4,-1,-1,6, 7,-1,4,-1], [3,-1,-1,-1, -1,-1,4,-1],
                        [5,-1,-1,7, 5,-1,3,-1], [2,-1,-1,4, 5,-1,-1,-1],
                        [7,-1,6,-1, 4,-1,2,-1], [4,-1,-1,-1, -1,-1,-1,-1],
                        [9,-1,-1,11, 9,-1,7,-1], [8,-1,-1,6, 8,-1,-1,-1],
                        [7,-1,-1,6, 4,-1,2,-1], [3,-1,-1,5, 3,-1,-1,-1],
                        [2,-1,4,-1, 5,-1,4,-1], [4,-1,-1,3, 1,-1,-1,-1],
                        [0,-1,-1,2, 4,-1,-1,-1], [4,-1,-1,-1, -1,-1,-1,-1]
                    ],
                    instruments: { piano: true, harp: false, strings: 0.72, flute: 0.45, horn: 0, bells: 0.55, perc: 0 }
                },
                // Movement VIII (Bars 113-128): Peaceful Starlight & Resolution back into Bar 1
                {
                    chords: [
                        [0,2,4,7], [5,0,2,5], [2,4,6,9], [6,1,3,6],
                        [0,2,4,7], [3,5,0,4], [5,0,2,5], [4,6,1,4],
                        [0,2,4,7], [5,0,2,5], [2,4,6,9], [6,1,3,6],
                        [3,5,0,4], [5,0,2,5], [0,2,4,7], [0,2,4,7]
                    ],
                    melody: [
                        [7,-1,-1,6, 4,-1,2,-1], [5,-1,-1,4, 2,-1,-1,-1],
                        [6,-1,-1,9, 6,-1,4,-1], [6,-1,-1,-1, 3,-1,-1,-1],
                        [4,-1,-1,7, 9,-1,7,-1], [5,-1,-1,3, 5,-1,-1,-1],
                        [4,-1,-1,2, 0,-1,2,-1], [4,-1,-1,-1, -1,-1,-1,-1],
                        [11,-1,-1,9, 7,-1,4,-1], [5,-1,-1,4, 2,-1,-1,-1],
                        [6,-1,-1,4, 2,-1,4,-1], [6,-1,-1,-1, -1,-1,-1,-1],
                        [5,-1,-1,3, 2,-1,-1,-1], [2,-1,-1,0, -1,-1,-1,-1],
                        [4,-1,-1,-1, 0,-1,-1,-1], [0,-1,-1,-1, -1,-1,-1,-1]
                    ],
                    instruments: { piano: true, harp: true, strings: 0.60, flute: 0.75, horn: 0.2, bells: 0.70, perc: 0 }
                }
            ];

            // Scale tables (semitone offsets from root MIDI note) for each biome/state
            this.themeModes = {
                peaceful: { root: 50, bpm: 84,  scale: [0, 2, 3, 5, 7, 9, 10] }, // D Dorian (lush, adventurous)
                town:     { root: 55, bpm: 94,  scale: [0, 2, 4, 5, 7, 9, 11] }, // G Major (warm, folk)
                night:    { root: 48, bpm: 68,  scale: [0, 2, 3, 5, 7, 8, 10] }, // C Natural Minor (serene, starry)
                combat:   { root: 50, bpm: 118, scale: [0, 2, 3, 5, 7, 8, 10] }, // D Minor (driving)
                boss:     { root: 45, bpm: 130, scale: [0, 1, 3, 5, 7, 8, 10] }, // A Phrygian (epic, menacing)
                ashen:    { root: 47, bpm: 100, scale: [0, 1, 4, 5, 7, 8, 10] }, // B Phrygian Dominant (volcanic)
                astral:   { root: 53, bpm: 78,  scale: [0, 2, 4, 6, 7, 9, 11] }  // F Lydian (ethereal, floating)
            };
        }

        midiToFreq(midi) {
            return 440 * Math.pow(2, (midi - 69) / 12);
        }

        degreeToFreq(degree, octaveOffset = 0) {
            const cfg = this.themeModes[this.currentTheme] || this.themeModes.peaceful;
            const scale = cfg.scale;
            const len = scale.length;
            const norm = ((degree % len) + len) % len;
            const oct = Math.floor(degree / len) + octaveOffset;
            return this.midiToFreq(cfg.root + scale[norm] + oct * 12);
        }

        init(audioSys) {
            if (!audioSys || !audioSys.ctx) return;
            this.ctx = audioSys.ctx;
            this.master = audioSys.master;

            // Mastering Compressor so lush orchestration stays warm & never clips
            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -16;
            this.compressor.knee.value = 18;
            this.compressor.ratio.value = 3.5;
            this.compressor.attack.value = 0.015;
            this.compressor.release.value = 0.22;
            this.compressor.connect(this.master);

            // Music bus
            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = 0.26;
            this.musicGain.connect(this.compressor);

            // SFX / Footstep bus
            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = 0.38;
            this.sfxGain.connect(this.compressor);

            // Character Formant Voice bus
            this.voiceGain = this.ctx.createGain();
            this.voiceGain.gain.value = 0.55;
            this.voiceGain.connect(this.compressor);

            this.createNoiseBuffer();
            this.createStereoReverb();
            this.createStereoDelay();
            this.createWindAmbience();
            this.startMusicScheduler();
        }

        createNoiseBuffer() {
            const sr = this.ctx.sampleRate;
            const len = sr * 2;
            const buf = this.ctx.createBuffer(1, len, sr);
            const data = buf.getChannelData(0);
            let b0 = 0, b1 = 0, b2 = 0;
            for (let i = 0; i < len; i++) {
                const white = Math.random() * 2 - 1;
                b0 = 0.997 * b0 + white * 0.029;
                b1 = 0.985 * b1 + white * 0.032;
                b2 = 0.950 * b2 + white * 0.048;
                data[i] = (b0 + b1 + b2 + white * 0.18) * 0.6;
            }
            this.noiseBuffer = buf;
        }

        createStereoReverb() {
            try {
                const sr = this.ctx.sampleRate;
                const length = Math.floor(sr * 3.0);
                const impulse = this.ctx.createBuffer(2, length, sr);
                for (let ch = 0; ch < 2; ch++) {
                    const data = impulse.getChannelData(ch);
                    let lp = 0;
                    for (let i = 0; i < length; i++) {
                        const env = Math.pow(1 - i / length, 2.6);
                        const noise = (Math.random() * 2 - 1) * env;
                        lp = lp * 0.65 + noise * 0.35; // warm cathedral damping
                        data[i] = lp;
                    }
                }
                const convolver = this.ctx.createConvolver();
                convolver.buffer = impulse;
                const wet = this.ctx.createGain();
                wet.gain.value = 0.34;
                this.reverbSend = this.ctx.createGain();
                this.reverbSend.gain.value = 1.0;
                this.reverbSend.connect(convolver);
                convolver.connect(wet);
                wet.connect(this.musicGain);
            } catch (e) {
                console.warn('Stereo reverb fallback:', e);
            }
        }

        createStereoDelay() {
            try {
                const delayL = this.ctx.createDelay(1.0);
                const delayR = this.ctx.createDelay(1.0);
                delayL.delayTime.value = 0.34;
                delayR.delayTime.value = 0.51;
                const fbL = this.ctx.createGain(); fbL.gain.value = 0.28;
                const fbR = this.ctx.createGain(); fbR.gain.value = 0.24;
                const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
                const wet = this.ctx.createGain(); wet.gain.value = 0.22;

                this.delaySend = this.ctx.createGain();
                this.delaySend.gain.value = 1.0;
                this.delaySend.connect(lp);
                lp.connect(delayL);
                delayL.connect(fbL); fbL.connect(delayR);
                delayR.connect(fbR); fbR.connect(delayL);

                if (typeof this.ctx.createStereoPanner === 'function') {
                    const panL = this.ctx.createStereoPanner(); panL.pan.value = -0.55;
                    const panR = this.ctx.createStereoPanner(); panR.pan.value = 0.55;
                    delayL.connect(panL); panL.connect(wet);
                    delayR.connect(panR); panR.connect(wet);
                } else {
                    delayL.connect(wet); delayR.connect(wet);
                }
                wet.connect(this.musicGain);
            } catch (e) {}
        }

        createWindAmbience() {
            try {
                if (!this.noiseBuffer) return;
                const src = this.ctx.createBufferSource();
                src.buffer = this.noiseBuffer;
                src.loop = true;
                this.windFilter = this.ctx.createBiquadFilter();
                this.windFilter.type = 'bandpass';
                this.windFilter.frequency.value = 380;
                this.windFilter.Q.value = 2.2;
                this.windGain = this.ctx.createGain();
                this.windGain.gain.value = 0;
                src.connect(this.windFilter);
                this.windFilter.connect(this.windGain);
                this.windGain.connect(this.compressor);
                src.start();
            } catch (e) {}
        }

        routeVoice(node, panVal = 0, revAmt = 0.45, delayAmt = 0) {
            let out = node;
            if (typeof this.ctx.createStereoPanner === 'function' && panVal !== 0) {
                const pan = this.ctx.createStereoPanner();
                pan.pan.value = Math.max(-1, Math.min(1, panVal));
                node.connect(pan);
                out = pan;
            }
            out.connect(this.musicGain);
            if (this.reverbSend && revAmt > 0) {
                const rg = this.ctx.createGain();
                rg.gain.value = revAmt;
                out.connect(rg);
                rg.connect(this.reverbSend);
            }
            if (this.delaySend && delayAmt > 0) {
                const dg = this.ctx.createGain();
                dg.gain.value = delayAmt;
                out.connect(dg);
                dg.connect(this.delaySend);
            }
        }

        // --- INSTRUMENT 1: CONCERT FELT PIANO ---
        playPiano(freq, time, dur = 1.6, vel = 0.14, pan = 0) {
            const o1 = this.ctx.createOscillator();
            const o2 = this.ctx.createOscillator();
            const o3 = this.ctx.createOscillator();
            o1.type = 'triangle'; o1.frequency.setValueAtTime(freq, time);
            o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, time);
            o3.type = 'sine'; o3.frequency.setValueAtTime(freq * 3, time);

            const g1 = this.ctx.createGain(); g1.gain.value = 0.72;
            const g2 = this.ctx.createGain(); g2.gain.value = 0.22;
            const g3 = this.ctx.createGain(); g3.gain.value = 0.06;

            const filt = this.ctx.createBiquadFilter();
            filt.type = 'lowpass';
            filt.frequency.setValueAtTime(Math.min(5200, freq * 7.5), time);
            filt.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.8), time + dur);

            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0.0001, time);
            env.gain.linearRampToValueAtTime(vel, time + 0.012);
            env.gain.exponentialRampToValueAtTime(vel * 0.42, time + 0.22);
            env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

            o1.connect(g1); g1.connect(filt);
            o2.connect(g2); g2.connect(filt);
            o3.connect(g3); g3.connect(filt);
            filt.connect(env);
            this.routeVoice(env, pan, 0.55, 0.12);

            o1.start(time); o2.start(time); o3.start(time);
            o1.stop(time + dur + 0.05); o2.stop(time + dur + 0.05); o3.stop(time + dur + 0.05);
        }

        // --- INSTRUMENT 2: CELTIC HARP / PLUCKED LUTE ---
        playHarp(freq, time, dur = 1.4, vel = 0.10, pan = 0.25) {
            const osc = this.ctx.createOscillator();
            const osc2 = this.ctx.createOscillator();
            osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, time);
            osc2.type = 'sawtooth'; osc2.frequency.setValueAtTime(freq * 2, time);

            const g2 = this.ctx.createGain(); g2.gain.value = 0.18;
            const filt = this.ctx.createBiquadFilter();
            filt.type = 'lowpass';
            filt.frequency.setValueAtTime(Math.min(6000, freq * 8), time);
            filt.frequency.exponentialRampToValueAtTime(Math.max(500, freq * 1.5), time + dur * 0.8);

            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0.0001, time);
            env.gain.linearRampToValueAtTime(vel, time + 0.006);
            env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

            osc.connect(filt); osc2.connect(g2); g2.connect(filt);
            filt.connect(env);
            this.routeVoice(env, pan, 0.65, 0.35);

            osc.start(time); osc2.start(time);
            osc.stop(time + dur + 0.04); osc2.stop(time + dur + 0.04);
        }

        // --- INSTRUMENT 3: LUSH ORCHESTRAL STRINGS (3-VOICE DETUNED CHORUS) ---
        playStringsChord(freqs, time, dur = 2.8, vel = 0.065) {
            const filt = this.ctx.createBiquadFilter();
            filt.type = 'lowpass';
            filt.Q.value = 0.7;
            filt.frequency.setValueAtTime(520, time);
            filt.frequency.linearRampToValueAtTime(1450, time + dur * 0.45);
            filt.frequency.linearRampToValueAtTime(700, time + dur);

            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0.0001, time);
            env.gain.linearRampToValueAtTime(vel, time + Math.min(0.85, dur * 0.35));
            env.gain.setValueAtTime(vel * 0.9, time + dur * 0.72);
            env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.35);

            filt.connect(env);
            this.routeVoice(env, 0, 0.85, 0);

            const detunes = [-7, 0, 7];
            for (let fIdx = 0; fIdx < freqs.length; fIdx++) {
                const f = freqs[fIdx];
                for (let d = 0; d < detunes.length; d++) {
                    const osc = this.ctx.createOscillator();
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(f, time);
                    osc.detune.setValueAtTime(detunes[d], time);
                    const g = this.ctx.createGain();
                    g.gain.value = 1 / (freqs.length * 3);
                    osc.connect(g); g.connect(filt);
                    osc.start(time);
                    osc.stop(time + dur + 0.4);
                }
            }
        }

        // --- INSTRUMENT 4: EXPRESSIVE SOLO FLUTE / OCARINA ---
        playFlute(freq, time, dur = 0.9, vel = 0.11, pan = -0.18) {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq * 0.992, time);
            osc.frequency.exponentialRampToValueAtTime(freq, time + 0.055);

            // Delayed natural vibrato
            const vib = this.ctx.createOscillator();
            const vibGain = this.ctx.createGain();
            vib.frequency.setValueAtTime(5.1, time);
            vibGain.gain.setValueAtTime(0, time);
            vibGain.gain.linearRampToValueAtTime(freq * 0.011, time + Math.min(0.45, dur * 0.6));
            vib.connect(vibGain);
            vibGain.connect(osc.frequency);

            // Subtle breathy air layer
            let breathSrc = null;
            if (this.noiseBuffer) {
                breathSrc = this.ctx.createBufferSource();
                breathSrc.buffer = this.noiseBuffer;
                const bp = this.ctx.createBiquadFilter();
                bp.type = 'bandpass'; bp.frequency.setValueAtTime(freq * 2.2, time); bp.Q.value = 5.0;
                const bg = this.ctx.createGain();
                bg.gain.setValueAtTime(0.0001, time);
                bg.gain.linearRampToValueAtTime(vel * 0.16, time + 0.04);
                bg.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.5);
                breathSrc.connect(bp); bp.connect(bg);
                this.routeVoice(bg, pan, 0.5, 0.2);
                breathSrc.start(time); breathSrc.stop(time + dur + 0.05);
            }

            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0.0001, time);
            env.gain.linearRampToValueAtTime(vel, time + 0.075);
            env.gain.setValueAtTime(vel * 0.88, time + Math.max(0.08, dur * 0.72));
            env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.08);

            osc.connect(env);
            this.routeVoice(env, pan, 0.72, 0.32);

            osc.start(time); vib.start(time);
            osc.stop(time + dur + 0.12); vib.stop(time + dur + 0.12);
        }

        // --- INSTRUMENT 5: WARM FRENCH HORN / BRASS ---
        playHorn(freq, time, dur = 1.6, vel = 0.12, pan = 0.22) {
            const osc = this.ctx.createOscillator();
            const osc2 = this.ctx.createOscillator();
            osc.type = 'sawtooth'; osc.frequency.setValueAtTime(freq, time);
            osc2.type = 'sawtooth'; osc2.frequency.setValueAtTime(freq, time); osc2.detune.setValueAtTime(5, time);

            const filt = this.ctx.createBiquadFilter();
            filt.type = 'lowpass'; filt.Q.value = 1.4;
            filt.frequency.setValueAtTime(280, time);
            filt.frequency.exponentialRampToValueAtTime(Math.min(2200, freq * 5.2), time + 0.18);
            filt.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 2.2), time + dur);

            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0.0001, time);
            env.gain.linearRampToValueAtTime(vel, time + 0.14);
            env.gain.setValueAtTime(vel * 0.85, time + dur * 0.72);
            env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.15);

            osc.connect(filt); osc2.connect(filt); filt.connect(env);
            this.routeVoice(env, pan, 0.78, 0.1);

            osc.start(time); osc2.start(time);
            osc.stop(time + dur + 0.2); osc2.stop(time + dur + 0.2);
        }

        // --- INSTRUMENT 6: DEEP CELLO / SUB BASS ---
        playBass(freq, time, dur = 1.8, vel = 0.18) {
            const o1 = this.ctx.createOscillator();
            const o2 = this.ctx.createOscillator();
            o1.type = 'sine'; o1.frequency.setValueAtTime(freq, time);
            o2.type = 'triangle'; o2.frequency.setValueAtTime(freq * 2, time);
            const g2 = this.ctx.createGain(); g2.gain.value = 0.22;

            const filt = this.ctx.createBiquadFilter();
            filt.type = 'lowpass'; filt.frequency.setValueAtTime(340, time);

            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0.0001, time);
            env.gain.linearRampToValueAtTime(vel, time + 0.06);
            env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

            o1.connect(filt); o2.connect(g2); g2.connect(filt); filt.connect(env);
            this.routeVoice(env, 0, 0.2, 0);

            o1.start(time); o2.start(time);
            o1.stop(time + dur + 0.05); o2.stop(time + dur + 0.05);
        }

        // --- INSTRUMENT 7: CELESTA / CRYSTAL BELLS ---
        playBell(freq, time, dur = 2.0, vel = 0.075, pan = -0.3) {
            const o1 = this.ctx.createOscillator();
            const o2 = this.ctx.createOscillator();
            o1.type = 'sine'; o1.frequency.setValueAtTime(freq, time);
            o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2.756, time); // bell overtone
            const g2 = this.ctx.createGain(); g2.gain.value = 0.25;

            const env = this.ctx.createGain();
            env.gain.setValueAtTime(0.0001, time);
            env.gain.linearRampToValueAtTime(vel, time + 0.008);
            env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

            o1.connect(env); o2.connect(g2); g2.connect(env);
            this.routeVoice(env, pan, 0.85, 0.45);

            o1.start(time); o2.start(time);
            o1.stop(time + dur + 0.05); o2.stop(time + dur + 0.05);
        }

        // --- INSTRUMENT 8: CINEMATIC PERCUSSION (TAIKO, BRUSHED SNARE, SHAKER) ---
        playPerc(type, time, vel = 0.24) {
            if (type === 'taiko') {
                const osc = this.ctx.createOscillator();
                const env = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(125, time);
                osc.frequency.exponentialRampToValueAtTime(38, time + 0.28);
                env.gain.setValueAtTime(vel, time);
                env.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
                osc.connect(env);
                this.routeVoice(env, 0, 0.35, 0);
                osc.start(time); osc.stop(time + 0.36);
            } else if (type === 'snare' && this.noiseBuffer) {
                const src = this.ctx.createBufferSource();
                src.buffer = this.noiseBuffer;
                const bp = this.ctx.createBiquadFilter();
                bp.type = 'bandpass'; bp.frequency.setValueAtTime(1600, time); bp.Q.value = 1.2;
                const env = this.ctx.createGain();
                env.gain.setValueAtTime(vel * 0.5, time);
                env.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
                src.connect(bp); bp.connect(env);
                this.routeVoice(env, 0.1, 0.3, 0);
                src.start(time); src.stop(time + 0.16);
            } else if (type === 'shaker' && this.noiseBuffer) {
                const src = this.ctx.createBufferSource();
                src.buffer = this.noiseBuffer;
                const hp = this.ctx.createBiquadFilter();
                hp.type = 'highpass'; hp.frequency.setValueAtTime(5200, time);
                const env = this.ctx.createGain();
                env.gain.setValueAtTime(vel * 0.22, time);
                env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
                src.connect(hp); hp.connect(env);
                this.routeVoice(env, -0.22, 0.15, 0);
                src.start(time); src.stop(time + 0.07);
            }
        }

        // --- FORMANT CHARACTER VOICE SYNTH (NON-AI, EXPRESSIVE RPG VOICES) ---
        playCharacterVoiceSyllable(npcId = 'default', ch = 'a', idx = 0) {
            if (!this.ctx || !this.voiceGain) return;
            const profile = (typeof window.getNpcVoiceProfile === 'function')
                ? window.getNpcVoiceProfile(npcId)
                : { gender: 'male', pitch: 1.0, style: 'warm' };

            const now = this.ctx.currentTime;
            // Base fundamental frequency per character gender + unique pitch
            const baseF0 = profile.gender === 'young' ? 290
                : profile.gender === 'female' ? 235
                : 138;
            // Natural speech inflection contour across syllables
            const contour = Math.sin(idx * 0.55) * 0.06 + (Math.random() - 0.5) * 0.05;
            const f0 = Math.max(75, Math.min(480, baseF0 * (profile.pitch || 1.0) * (1 + contour)));

            // Map letter to vowel formant frequencies [F1, F2]
            const c = (ch || 'a').toLowerCase();
            const formants = {
                a: [720, 1220], e: [520, 1850], i: [310, 2250],
                o: [460, 880],  u: [330, 740]
            };
            const vowelKey = 'aeiou'.includes(c) ? c : 'aeiou'[c.charCodeAt(0) % 5];
            const [f1, f2] = formants[vowelKey];
            const formantShift = profile.gender === 'young' ? 1.22 : profile.gender === 'female' ? 1.12 : 0.94;

            const glottal = this.ctx.createOscillator();
            glottal.type = (profile.style === 'gruff' || profile.style === 'elder') ? 'sawtooth' : 'triangle';
            glottal.frequency.setValueAtTime(f0, now);
            glottal.frequency.exponentialRampToValueAtTime(f0 * (1.03 - (idx % 3) * 0.02), now + 0.065);

            const filt1 = this.ctx.createBiquadFilter();
            filt1.type = 'bandpass'; filt1.frequency.setValueAtTime(f1 * formantShift, now); filt1.Q.value = 4.5;
            const filt2 = this.ctx.createBiquadFilter();
            filt2.type = 'bandpass'; filt2.frequency.setValueAtTime(f2 * formantShift, now); filt2.Q.value = 5.5;

            const env = this.ctx.createGain();
            const dur = profile.style === 'elder' || profile.style === 'mystic' ? 0.088 : 0.068;
            const vol = (typeof window.voiceVolume === 'number' ? window.voiceVolume : 0.88) * 0.22;
            env.gain.setValueAtTime(0.0001, now);
            env.gain.linearRampToValueAtTime(vol, now + 0.012);
            env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

            glottal.connect(filt1); glottal.connect(filt2);
            filt1.connect(env); filt2.connect(env);
            env.connect(this.voiceGain);

            glottal.start(now);
            glottal.stop(now + dur + 0.02);
        }

        // Kept for backwards compatibility if anything calls playTalkBlip
        playTalkBlip(charId = 'default') {
            this.playCharacterVoiceSyllable(charId, 'a', Math.floor(Math.random() * 10));
        }

        playFootstep() {
            if (!this.ctx || !this.sfxGain) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(88 + Math.random() * 26, now);
            osc.frequency.exponentialRampToValueAtTime(38, now + 0.07);
            filter.type = 'lowpass'; filter.frequency.setValueAtTime(300, now);
            gain.gain.setValueAtTime(0.04, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
            osc.connect(filter); filter.connect(gain); gain.connect(this.sfxGain);
            osc.start(now); osc.stop(now + 0.09);
        }

        getNowPlayingInfo() {
            const bar = Math.floor(this.currentStep / this.stepsPerBar) % this.totalBars;
            const movIdx = Math.floor(bar / 16);
            return {
                bar: bar + 1,
                totalBars: this.totalBars,
                movementIndex: movIdx,
                movementName: this.movementNames[movIdx] || this.movementNames[0],
                theme: this.currentTheme
            };
        }

        skipToNextMovement() {
            const bar = Math.floor(this.currentStep / this.stepsPerBar) % this.totalBars;
            const nextMov = (Math.floor(bar / 16) + 1) % 8;
            this.currentStep = nextMov * 16 * this.stepsPerBar;
        }

        updateThemeState() {
            if (!window.player) return;
            const px = window.player.x, pz = window.player.z;
            const distToTown = Math.hypot(px - 50, pz - 50);
            const activeDim = window.getActiveDimension ? window.getActiveDimension() : 'overworld';
            const isNight = (window.nightBlend || 0) > 0.45;

            const bossBar = document.getElementById('boss-bar-container');
            const bossActive = bossBar && bossBar.style.display === 'flex';

            let combatAggro = false;
            if (window.enemies && window.enemies.length) {
                for (let i = 0; i < window.enemies.length; i++) {
                    const e = window.enemies[i];
                    if (e.active && Math.hypot(px - e.x, pz - e.z) < 32) {
                        combatAggro = true;
                        break;
                    }
                }
            }

            if (bossActive) this.targetTheme = 'boss';
            else if (combatAggro) this.targetTheme = 'combat';
            else if (activeDim === 'ashen') this.targetTheme = 'ashen';
            else if (activeDim === 'nexus' || activeDim === 'twilight' || activeDim.startsWith('part3_')) this.targetTheme = 'astral';
            else if (distToTown < 80) this.targetTheme = 'town';
            else if (isNight) this.targetTheme = 'night';
            else this.targetTheme = 'peaceful';

            this.currentTheme = this.targetTheme;

            // Update wind audio for paragliding
            if (this.windGain && this.windFilter && this.ctx) {
                if (window.player.gliding) {
                    this.windGain.gain.setTargetAtTime(0.11, this.ctx.currentTime, 0.2);
                    this.windFilter.frequency.setTargetAtTime(580 + Math.abs(window.player.vy || 0) * 75, this.ctx.currentTime, 0.2);
                } else {
                    this.windGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.4);
                }
            }

            // Update footsteps
            if (window.player.onGround && (Math.abs(window.player.vx) > 0.5 || Math.abs(window.player.vz) > 0.5)) {
                this.footstepTimer += 0.05;
                const rate = window.keys && window.keys.shift ? 0.24 : 0.38;
                if (this.footstepTimer > rate) {
                    this.footstepTimer = 0;
                    this.playFootstep();
                }
            }
        }

        scheduleStep(stepIndex, time, stepDur) {
            if (!this.enabled) return;
            const totalSteps = this.totalBars * this.stepsPerBar;
            const s = stepIndex % totalSteps;
            const bar = Math.floor(s / this.stepsPerBar);
            const sub = s % this.stepsPerBar; // 0..7 eighth-notes per bar
            const movIdx = Math.floor(bar / 16);
            const barInMov = bar % 16;

            const mov = this.movements[movIdx];
            const chord = mov.chords[barInMov];
            const melRow = mov.melody[barInMov];
            const inst = mov.instruments;
            const theme = this.currentTheme;
            const isIntense = theme === 'combat' || theme === 'boss';
            const isQuiet = theme === 'night' || theme === 'astral';

            // 1. Deep Cello / Sub Bass on beat 1 (and beat 3 for momentum)
            if (sub === 0) {
                this.playBass(this.degreeToFreq(chord[0], -1), time, stepDur * 7.2, isIntense ? 0.22 : 0.16);
            } else if (sub === 4 && (isIntense || movIdx === 4 || movIdx === 5)) {
                this.playBass(this.degreeToFreq(chord[2] || chord[0], -1), time, stepDur * 3.6, 0.15);
            }

            // 2. Lush Orchestral Strings Swell on bar downbeat
            const strLevel = isQuiet ? Math.max(0.55, inst.strings) : isIntense ? 0.9 : inst.strings;
            if (sub === 0 && strLevel > 0) {
                const freqs = chord.map((deg, idx) => this.degreeToFreq(deg, idx >= 2 ? 1 : 0));
                this.playStringsChord(freqs, time, stepDur * 7.8, 0.058 * strLevel);
            }

            // 3. Concert Felt Piano (broken chord voicings & counter-rhythm)
            if (inst.piano) {
                if (sub === 0) {
                    this.playPiano(this.degreeToFreq(chord[0], 0), time, stepDur * 4.5, 0.11, -0.15);
                    this.playPiano(this.degreeToFreq(chord[1], 0), time + 0.025, stepDur * 4.0, 0.09, 0.05);
                } else if (sub === 2 || sub === 6) {
                    const deg = chord[(sub / 2) % chord.length];
                    this.playPiano(this.degreeToFreq(deg, 1), time, stepDur * 2.8, 0.075, 0.15);
                } else if (sub === 4 && !isQuiet) {
                    this.playPiano(this.degreeToFreq(chord[2], 0), time, stepDur * 3.5, 0.085, -0.08);
                }
            }

            // 4. Celtic Harp Arpeggios (flowing eighth-note shimmer)
            if (inst.harp && (!isIntense || sub % 2 === 0)) {
                const arpOrder = [0, 1, 2, 3, 2, 1, 2, 3];
                const deg = chord[arpOrder[sub] % chord.length];
                const oct = sub >= 3 && sub <= 5 ? 1 : 0;
                const pan = -0.35 + (sub / 7) * 0.7;
                this.playHarp(this.degreeToFreq(deg, oct), time, stepDur * 3.4, isQuiet ? 0.065 : 0.085, pan);
            }

            // 5. Primary Composed Melody (Solo Flute / Piano / Heroic Horn)
            const melDeg = melRow[sub];
            if (melDeg !== -1) {
                // Measure how long this note sustains until next melody note
                let hold = 1;
                for (let k = sub + 1; k < 8 && melRow[k] === -1; k++) hold++;
                const noteDur = stepDur * (hold + 0.35);
                const melFreq = this.degreeToFreq(melDeg, 1);

                if (theme === 'boss' || theme === 'ashen') {
                    this.playHorn(this.degreeToFreq(melDeg, 0), time, noteDur, 0.14, 0.15);
                    if (inst.flute > 0.5) this.playFlute(melFreq, time, noteDur, 0.07, -0.2);
                } else if (theme === 'night' || theme === 'astral') {
                    this.playPiano(melFreq, time, noteDur * 1.4, 0.12, 0.1);
                    if (hold >= 2) this.playBell(this.degreeToFreq(melDeg, 2), time, noteDur * 1.6, 0.065, -0.3);
                } else {
                    if (inst.flute > 0) this.playFlute(melFreq, time, noteDur, 0.105 * inst.flute, -0.15);
                    if (inst.horn > 0.4) this.playHorn(this.degreeToFreq(melDeg, 0), time, noteDur, 0.095 * inst.horn, 0.22);
                    if (inst.flute <= 0.5) this.playPiano(melFreq, time, noteDur * 1.3, 0.11, 0.08);
                }
            }

            // 6. Shimmering Celesta Bells on accent beats
            if (inst.bells > 0 && (sub === 0 || sub === 5) && (bar % 2 === 0 || theme === 'astral')) {
                const bellDeg = chord[(bar + sub) % chord.length];
                this.playBell(this.degreeToFreq(bellDeg, 2), time, stepDur * 5.0, 0.058 * inst.bells, (sub === 0 ? -0.35 : 0.35));
            }

            // 7. Cinematic Percussion (adaptive to movement + combat/boss)
            const percLevel = theme === 'boss' ? 1.0 : theme === 'combat' ? 0.85 : theme === 'ashen' ? 0.65 : inst.perc;
            if (percLevel > 0.05) {
                if (theme === 'boss') {
                    if (sub === 0 || sub === 3 || sub === 4 || sub === 6) this.playPerc('taiko', time, 0.26);
                    if (sub === 2 || sub === 6) this.playPerc('snare', time, 0.20);
                } else if (theme === 'combat') {
                    if (sub === 0 || sub === 4) this.playPerc('taiko', time, 0.24);
                    if (sub === 2 || sub === 6) this.playPerc('snare', time, 0.16);
                    if (sub % 2 === 1) this.playPerc('shaker', time, 0.14);
                } else {
                    if (sub === 0) this.playPerc('taiko', time, 0.16 * percLevel);
                    if (sub === 4 && percLevel > 0.5) this.playPerc('taiko', time, 0.11 * percLevel);
                    if (sub === 2 || sub === 6) this.playPerc('shaker', time, 0.12 * percLevel);
                }
            }
        }

        startMusicScheduler() {
            if (this.schedulerTimer) clearInterval(this.schedulerTimer);
            this.nextNoteTime = this.ctx ? this.ctx.currentTime + 0.1 : 0;

            this.schedulerTimer = setInterval(() => {
                if (!this.ctx || !window.gameStarted) return;
                if (this.ctx.state === 'suspended') return;
                this.updateThemeState();

                const cfg = this.themeModes[this.currentTheme] || this.themeModes.peaceful;
                const eighthDur = (60 / cfg.bpm) / 2;

                // If browser tab was backgrounded, snap nextNoteTime forward cleanly
                if (this.nextNoteTime < this.ctx.currentTime - 0.5) {
                    this.nextNoteTime = this.ctx.currentTime + 0.05;
                }

                while (this.nextNoteTime < this.ctx.currentTime + 0.16) {
                    this.scheduleStep(this.currentStep, this.nextNoteTime, eighthDur);
                    this.nextNoteTime += eighthDur;
                    this.currentStep = (this.currentStep + 1) % (this.totalBars * this.stepsPerBar);
                }
            }, 50);
        }
    }

    // --------------------------------------------------------------------------
    // 3. ADVANCED MOBILE TOUCH CONTROLS & ANALOG JOYSTICK
    // --------------------------------------------------------------------------
    class AdvancedMobileControls {
        constructor() {
            this.isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || /[?&]touch=1\b/.test(window.location.search);
            this.joystickTouchId = null;
            this.lookTouchId = null;
            this.joystickCenter = { x: 0, y: 0 };
            this.lastLook = { x: 0, y: 0 };
            this.lookEuler = null;
            this.autoAttack = false;
            this.autoAttackTimer = null;
            this.init();
        }

        init() {
            if (!this.isTouch) return;
            document.body.classList.add('touch-mode');

            // Set up look euler
            whenGameReady(() => {
                if (window.THREE) {
                    this.lookEuler = new window.THREE.Euler(0, 0, 0, 'YXZ');
                }
            });

            this.injectMobileHUDStyles();
            this.createEnhancedTouchControls();
            this.setupTouchLookDrag();
            this.setupMobileSafeScrolling();
        }

        injectMobileHUDStyles() {
            const style = document.createElement('style');
            style.innerHTML = `
                /* Mobile Touch Enhancements */
                body.touch-mode {
                    -webkit-user-select: none;
                    user-select: none;
                    touch-action: manipulation;
                }
                .touch-hud-action {
                    width: 58px; height: 58px; border-radius: 50%;
                    background: radial-gradient(circle at 35% 30%, rgba(18,48,68,0.88), rgba(6,18,28,0.82));
                    border: 1.5px solid rgba(140,236,244,0.65);
                    box-shadow: 0 4px 16px rgba(0,0,0,0.5), inset 0 0 10px rgba(0,229,255,0.15);
                    color: #e0f7fa; font-weight: bold; font-size: 11px;
                    display: flex; flex-direction: column; align-items: center; justify-content: center;
                    cursor: pointer; pointer-events: auto; touch-action: none;
                    transition: transform 0.1s, border-color 0.15s, background 0.15s;
                }
                .touch-hud-action:active, .touch-hud-action.active {
                    transform: scale(0.92);
                    border-color: #ffd783;
                    background: rgba(255,215,131,0.3);
                    box-shadow: 0 0 20px rgba(255,215,131,0.5);
                }
                .touch-hud-action span.icon {
                    font-size: 18px; line-height: 1; margin-bottom: 2px;
                }
                #mobile-weapon-bar {
                    position: fixed; top: 12px; left: 50%; transform: translateX(-50%);
                    display: flex; gap: 8px; z-index: 25; pointer-events: auto;
                }
                .mobile-wep-pill {
                    padding: 6px 12px; border-radius: 14px;
                    background: rgba(5,15,25,0.85); border: 1px solid rgba(140,236,244,0.4);
                    color: #c4dce3; font-size: 12px; font-weight: bold; cursor: pointer;
                    backdrop-filter: blur(5px);
                }
                .mobile-wep-pill.active {
                    border-color: #ffd783; color: #ffd783; background: rgba(255,215,131,0.18);
                    box-shadow: 0 0 12px rgba(255,215,131,0.3);
                }
                #mobile-recenter-btn {
                    position: fixed; right: 18px; top: 18px; z-index: 25;
                    width: 44px; height: 44px; border-radius: 50%;
                    background: rgba(5,18,28,0.8); border: 1px solid rgba(140,236,244,0.5);
                    color: #80deea; display: flex; align-items: center; justify-content: center;
                    font-size: 18px; cursor: pointer; pointer-events: auto;
                }
            `;
            document.head.appendChild(style);
        }

        createEnhancedTouchControls() {
            // Weapon switcher for mobile
            let wepBar = document.getElementById('mobile-weapon-bar');
            if (!wepBar) {
                wepBar = document.createElement('div');
                wepBar.id = 'mobile-weapon-bar';
                wepBar.innerHTML = `
                    <div class="mobile-wep-pill active" data-wep="sword">⚔️ Sword [1]</div>
                    <div class="mobile-wep-pill" data-wep="bow">🏹 Bow [2]</div>
                    <div class="mobile-wep-pill" data-wep="builder">📐 Rune [3]</div>
                    <div class="mobile-wep-pill" data-wep="gun">⚡ Gun [4]</div>
                `;
                document.body.appendChild(wepBar);

                wepBar.querySelectorAll('.mobile-wep-pill').forEach(pill => {
                    pill.addEventListener('pointerdown', (e) => {
                        e.preventDefault(); e.stopPropagation();
                        const wep = pill.dataset.wep;
                        if (window.player) {
                            window.player.activeWeapon = wep;
                            if (window.updateWeaponHUD) window.updateWeaponHUD();
                            wepBar.querySelectorAll('.mobile-wep-pill').forEach(p => p.classList.remove('active'));
                            pill.classList.add('active');
                            if (window.audio && typeof window.audio.uiClick === 'function') window.audio.uiClick();
                        }
                    });
                });
            }

            // Recenter Camera Button
            let recenterBtn = document.getElementById('mobile-recenter-btn');
            if (!recenterBtn) {
                recenterBtn = document.createElement('div');
                recenterBtn.id = 'mobile-recenter-btn';
                recenterBtn.title = 'Recenter Camera';
                recenterBtn.innerHTML = '🎯';
                recenterBtn.addEventListener('pointerdown', (e) => {
                    e.preventDefault(); e.stopPropagation();
                    if (window.camera && window.player) {
                        // Align camera looking forward
                        if (this.lookEuler) {
                            this.lookEuler.set(0, 0, 0);
                            window.camera.quaternion.setFromEuler(this.lookEuler);
                        }
                        if (navigator.vibrate) navigator.vibrate(20);
                    }
                });
                document.body.appendChild(recenterBtn);
            }

            // Enhance existing touch-buttons grid with Quick Potion and Sprint/Auto-Attack
            const touchButtonsGrid = document.getElementById('touch-buttons');
            if (touchButtonsGrid && !document.getElementById('touch-potion')) {
                // Add Quick Potion button
                const potionBtn = document.createElement('button');
                potionBtn.id = 'touch-potion';
                potionBtn.className = 'touch-btn';
                potionBtn.style.gridArea = '2 / 1';
                potionBtn.innerHTML = '🧪';
                potionBtn.title = 'Quick Potion';
                potionBtn.addEventListener('pointerdown', (e) => {
                    e.preventDefault(); e.stopPropagation();
                    if (window.player && window.player.inventory) {
                        if (window.player.inventory.potions > 0) {
                            window.player.inventory.potions--;
                            window.player.hp = Math.min(window.player.maxHp, window.player.hp + 50);
                            const hFill = document.getElementById('health-fill');
                            if (hFill) hFill.style.width = `${Math.min(100, (window.player.hp / window.player.maxHp) * 100)}%`;
                            if (window.audio && typeof window.audio.chime === 'function') window.audio.chime();
                            if (window.showMessage) window.showMessage('🧪 Health potion consumed (+50 HP)');
                            if (navigator.vibrate) navigator.vibrate(30);
                        } else {
                            if (window.showMessage) window.showMessage('No potions left in pack!');
                        }
                    }
                });
                touchButtonsGrid.appendChild(potionBtn);

                // Add Auto-attack toggle button
                const autoAtkBtn = document.createElement('button');
                autoAtkBtn.id = 'touch-auto-atk';
                autoAtkBtn.className = 'touch-btn';
                autoAtkBtn.style.gridArea = '2 / 2';
                autoAtkBtn.innerHTML = '⚔️ AUTO';
                autoAtkBtn.title = 'Toggle Auto-Attack';
                autoAtkBtn.addEventListener('pointerdown', (e) => {
                    e.preventDefault(); e.stopPropagation();
                    this.autoAttack = !this.autoAttack;
                    autoAtkBtn.style.color = this.autoAttack ? '#ffd783' : '#d6f4fb';
                    autoAtkBtn.style.borderColor = this.autoAttack ? '#ffd783' : 'rgba(140,236,244,.55)';
                    if (this.autoAttack) {
                        if (window.showMessage) window.showMessage('⚔️ Auto-Attack Enabled');
                        this.startAutoAttackLoop();
                    } else {
                        if (window.showMessage) window.showMessage('Auto-Attack Disabled');
                        if (this.autoAttackTimer) clearInterval(this.autoAttackTimer);
                    }
                    if (navigator.vibrate) navigator.vibrate(25);
                });
                touchButtonsGrid.appendChild(autoAtkBtn);
            }

            // Haptic vibration on existing buttons
            ['touch-attack', 'touch-jump', 'touch-glide', 'touch-interact'].forEach(id => {
                const btn = document.getElementById(id);
                if (btn) {
                    btn.addEventListener('pointerdown', () => {
                        if (navigator.vibrate) navigator.vibrate(18);
                    });
                }
            });
        }

        startAutoAttackLoop() {
            if (this.autoAttackTimer) clearInterval(this.autoAttackTimer);
            this.autoAttackTimer = setInterval(() => {
                if (!this.autoAttack || !window.gameStarted) return;
                // Check if any enemy is in attack range
                if (window.player && window.enemies) {
                    const px = window.player.x, pz = window.player.z;
                    let hasEnemyNearby = false;
                    for (let i = 0; i < window.enemies.length; i++) {
                        const e = window.enemies[i];
                        if (e.active && Math.hypot(px - e.x, pz - e.z) < 6.0) {
                            hasEnemyNearby = true;
                            break;
                        }
                    }
                    if (hasEnemyNearby && typeof window.performPrimaryAction === 'function') {
                        window.performPrimaryAction(0);
                    }
                }
            }, 350);
        }

        setupTouchLookDrag() {
            // Enhanced touch look drag on the right half of screen
            window.addEventListener('touchstart', (e) => {
                if (!window.gameStarted) return;
                for (let i = 0; i < e.changedTouches.length; i++) {
                    const t = e.changedTouches[i];
                    // If touch is on right 60% of screen and not over button
                    if (t.clientX > window.innerWidth * 0.40 && this.lookTouchId === null) {
                        const elem = document.elementFromPoint(t.clientX, t.clientY);
                        if (elem && (elem.closest('#touch-buttons') || elem.closest('button') || elem.closest('.mobile-wep-pill') || elem.closest('#mobile-recenter-btn') || elem.tagName === 'SELECT')) {
                            continue;
                        }
                        this.lookTouchId = t.identifier;
                        this.lastLook = { x: t.clientX, y: t.clientY };
                    }
                }
            }, { passive: true });

            window.addEventListener('touchmove', (e) => {
                if (this.lookTouchId === null || !window.camera || !this.lookEuler) return;
                for (let i = 0; i < e.changedTouches.length; i++) {
                    const t = e.changedTouches[i];
                    if (t.identifier === this.lookTouchId) {
                        const dx = t.clientX - this.lastLook.x;
                        const dy = t.clientY - this.lastLook.y;
                        this.lastLook = { x: t.clientX, y: t.clientY };

                        this.lookEuler.setFromQuaternion(window.camera.quaternion, 'YXZ');
                        this.lookEuler.y -= dx * 0.0038;
                        this.lookEuler.x -= dy * 0.0038;
                        this.lookEuler.x = Math.max(-1.48, Math.min(1.48, this.lookEuler.x));
                        this.lookEuler.z = 0;
                        window.camera.quaternion.setFromEuler(this.lookEuler);
                    }
                }
            }, { passive: true });

            const endTouch = (e) => {
                for (let i = 0; i < e.changedTouches.length; i++) {
                    if (e.changedTouches[i].identifier === this.lookTouchId) {
                        this.lookTouchId = null;
                    }
                }
            };
            window.addEventListener('touchend', endTouch, { passive: true });
            window.addEventListener('touchcancel', endTouch, { passive: true });
        }

        setupMobileSafeScrolling() {
            // Prevent bounce-scroll pull-to-refresh on mobile chrome/safari
            document.body.addEventListener('touchmove', (e) => {
                if (document.getElementById('inventory-hud')?.style.display === 'flex' ||
                    document.getElementById('world-map-overlay')?.style.display === 'flex' ||
                    document.getElementById('help-overlay')?.style.display === 'flex' ||
                    document.getElementById('stable-service-overlay')?.style.display === 'flex') {
                    // Allow scroll inside modal panels
                    return;
                }
                e.preventDefault();
            }, { passive: false });
        }
    }

    // --------------------------------------------------------------------------
    // 4. CHARACTER TALK: TYPEWRITER TEXT, VOICE BLIPS, PORTRAITS & SPEECH BUBBLES
    // --------------------------------------------------------------------------
    class DialogueEnhancer {
        constructor() {
            this.typewriterTimer = null;
            this.isTyping = false;
            this.currentFullText = '';
            this.lastSeenText = '';
            this.portraits = {
                'Archivist Selene': '📜',
                'Mayor Cedric': '👑',
                'Blacksmith Boris': '⚒️',
                'Little Timmy': '👦',
                'Elder Eira': '❄️',
                'Chief Ignis': '🔥',
                'Swamp Witch Elara': '🧪',
                'Sky Scholar Lyra': '🪶',
                'Architect Aris': '📐',
                'Hazel': '🐰',
                'Hilda': '🐴',
                'Merchant Lira': '🪙',
                'Chrono-Keeper': '⏳',
                'Captain Kael': '⚔️',
                'Miner': '⛏️',
                'Guard': '🛡️',
                'Mika': '🐇',
                'The Hollow King': '👑',
                'Aethelgard': '🗿',
                'Void Weaver': '🕸️'
            };
            this.init();
        }

        init() {
            this.enhanceDialogueBox();
            this.hookDialogueOpen();
        }

        enhanceDialogueBox() {
            const dlgBox = document.getElementById('dialogue-box');
            if (!dlgBox || document.getElementById('dlg-portrait-badge')) return;

            const header = document.createElement('div');
            header.style.cssText = 'display: flex; align-items: center; gap: 14px; margin-bottom: 12px;';

            const portrait = document.createElement('div');
            portrait.id = 'dlg-portrait-badge';
            portrait.style.cssText = `
                width: 52px; height: 52px; border-radius: 50%;
                background: linear-gradient(135deg, rgba(140,236,244,0.3), rgba(255,215,131,0.2));
                border: 2px solid #80deea; display: flex; align-items: center; justify-content: center;
                font-size: 28px; box-shadow: 0 0 16px rgba(0,229,255,0.4); flex-shrink: 0;
            `;
            portrait.innerHTML = '💬';

            const nameEl = document.getElementById('dialogue-name');
            if (nameEl) {
                nameEl.parentNode.insertBefore(header, nameEl);
                header.appendChild(portrait);
                header.appendChild(nameEl);
            }
        }

        hookDialogueOpen() {
            const textEl = document.getElementById('dialogue-text');
            const nameEl = document.getElementById('dialogue-name');
            const portrait = document.getElementById('dlg-portrait-badge');
            const dlgBox = document.getElementById('dialogue-box');

            if (textEl) {
                textEl.style.whiteSpace = 'pre-wrap';
                textEl.style.wordBreak = 'break-word';
                textEl.style.lineHeight = '1.6';
            }

            // Click or press to complete typewriter text instantly
            const fastForward = () => {
                if (this.isTyping && this.currentFullText) {
                    if (this.typewriterTimer) clearInterval(this.typewriterTimer);
                    this.typewriterTimer = null;
                    if (textEl) textEl.textContent = this.currentFullText;
                    this.isTyping = false;
                }
            };

            if (dlgBox) {
                dlgBox.style.pointerEvents = 'auto';
                dlgBox.style.cursor = 'pointer';
                dlgBox.addEventListener('click', fastForward);
            }
            window.addEventListener('keydown', (e) => {
                if (window.dlgActive && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) {
                    fastForward();
                }
            });

            // Reset lastSeenText when dialogue closes so speaking again replays typewriter
            const origCloseDlg = window.closeDialogue;
            if (typeof origCloseDlg === 'function' && !window._patchedCloseDialogue) {
                window._patchedCloseDialogue = true;
                window.closeDialogue = (...args) => {
                    this.lastSeenText = '';
                    this.isTyping = false;
                    if (this.typewriterTimer) { clearInterval(this.typewriterTimer); this.typewriterTimer = null; }
                    return origCloseDlg(...args);
                };
            }

            // Typewriter effect trigger via MutationObserver
            const observer = new MutationObserver(() => {
                if (!window.dlgActive || !textEl) return;
                const fullText = (textEl.textContent || textEl.innerText || '').trim();
                if (!fullText || fullText === '...' || this.isTyping || fullText === this.lastSeenText) return;

                // Update portrait
                if (nameEl && portrait) {
                    const speakerName = nameEl.innerText.trim();
                    portrait.innerHTML = this.portraits[speakerName] || '💬';
                }

                this.lastSeenText = fullText;
                this.startTypewriter(textEl, fullText, nameEl ? nameEl.innerText : 'default');
            });

            if (textEl) {
                observer.observe(textEl, { childList: true, characterData: true, subtree: true });
            }
        }

        startTypewriter(element, text, charName) {
            if (this.typewriterTimer) clearInterval(this.typewriterTimer);
            this.isTyping = true;
            this.currentFullText = text;
            element.textContent = '';
            let idx = 0;

            const charKey = (charName || 'default').toLowerCase();
            this.typewriterTimer = setInterval(() => {
                if (idx <= text.length) {
                    element.textContent = text.slice(0, idx);
                    idx++;
                    // Play expressive formant voice syllables only in RPG Formant Voice mode (no beeps over TTS!)
                    const voiceMode = window.voiceMode || 'natural';
                    const ch = text[idx - 1];
                    if (voiceMode === 'rpg_synth' && idx % 3 === 0 && ch && /[a-z0-9]/i.test(ch) && bgmEngine) {
                        const npcId = window.dlgNpc?.id || charKey;
                        bgmEngine.playCharacterVoiceSyllable(npcId, ch, idx);
                    }
                } else {
                    clearInterval(this.typewriterTimer);
                    this.typewriterTimer = null;
                    element.textContent = text;
                    this.isTyping = false;
                }
            }, 18);
        }
    }

    // --------------------------------------------------------------------------
    // 5. GRAPHICS & ANIMATIONS: FLOATING COMBAT TEXT & DYNAMIC PARTICLE ENGINE
    // --------------------------------------------------------------------------
    class FloatingCombatTextManager {
        constructor() {
            this.container = null;
            this.items = [];
            this.init();
        }

        init() {
            this.container = document.createElement('div');
            this.container.id = 'floating-combat-text-layer';
            this.container.style.cssText = `
                position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 12;
            `;
            document.body.appendChild(this.container);

            this.hookCombatEvents();
        }

        spawnText(text, worldX, worldY, worldZ, color = '#ff4444', isCrit = false) {
            if (!this.container) return;
            const el = document.createElement('div');
            el.innerText = text;
            el.style.cssText = `
                position: absolute; transform: translate(-50%, -50%);
                color: ${color}; font-weight: bold; font-family: 'Segoe UI', Tahoma, sans-serif;
                font-size: ${isCrit ? '22px' : '16px'};
                text-shadow: 0 2px 8px rgba(0,0,0,0.9), 0 0 ${isCrit ? '12px #ffd700' : '6px rgba(0,0,0,0.8)'};
                opacity: 1; transition: transform 0.8s ease-out, opacity 0.8s ease-in;
                white-space: nowrap; pointer-events: none;
            `;
            this.container.appendChild(el);

            const item = {
                el,
                pos: new (window.THREE ? window.THREE.Vector3 : Object)(worldX, worldY + 1.8, worldZ),
                life: 0.85,
                maxLife: 0.85,
                vy: 1.6 + Math.random() * 0.8,
                vx: (Math.random() - 0.5) * 0.8
            };
            this.items.push(item);
        }

        hookCombatEvents() {
            // Hook applyDamageToEnemy if exists
            const checkHook = setInterval(() => {
                if (window.applyDamageToEnemy && !window._origApplyDamage) {
                    clearInterval(checkHook);
                    window._origApplyDamage = window.applyDamageToEnemy;
                    window.applyDamageToEnemy = (enemy, damage, isCrit = false) => {
                        const res = window._origApplyDamage(enemy, damage);
                        if (enemy && enemy.mesh) {
                            const dmgText = isCrit ? `CRIT! -${Math.round(damage)}` : `-${Math.round(damage)}`;
                            combatTextEngine.spawnText(dmgText, enemy.x, enemy.y, enemy.z, isCrit ? '#ffd700' : '#ff5252', isCrit);
                        }
                        return res;
                    };
                }
            }, 100);
        }

        update(dt) {
            if (!this.items.length || !window.camera || !window.THREE) return;
            const cam = window.camera;
            const w = window.innerWidth, h = window.innerHeight;
            const screenPos = new window.THREE.Vector3();

            for (let i = this.items.length - 1; i >= 0; i--) {
                const item = this.items[i];
                item.life -= dt;
                item.pos.y += item.vy * dt;
                item.pos.x += item.vx * dt;

                screenPos.copy(item.pos).project(cam);

                if (screenPos.z > 1 || item.life <= 0) {
                    item.el.remove();
                    this.items.splice(i, 1);
                    continue;
                }

                const sx = (screenPos.x * 0.5 + 0.5) * w;
                const sy = (-screenPos.y * 0.5 + 0.5) * h;
                item.el.style.left = `${sx}px`;
                item.el.style.top = `${sy}px`;
                item.el.style.opacity = Math.max(0, item.life / item.maxLife);
            }
        }
    }

    // --------------------------------------------------------------------------
    // 6. GORGEOUS STYLIZED 3D VOLUMETRIC CLOUDS SYSTEM
    // --------------------------------------------------------------------------
    class Gorgeous3DCloudSystem {
        constructor() {
            this.cloudGroup = null;
            this.clouds = [];
            this.cloudMat = null;
            this.windSpeed = 2.4;
            this.worldRadius = 1800;
            this.init();
        }

        init() {
            whenGameReady(() => {
                const THREE = window.THREE;
                if (!THREE) return;

                this.cloudGroup = new THREE.Group();
                this.cloudGroup.name = 'gorgeous-3d-clouds';

                // Soft, fluffy cloud material that catches ambient and directional sunlight
                this.cloudMat = new THREE.MeshStandardMaterial({
                    color: 0xffffff,
                    roughness: 0.94,
                    metalness: 0.02,
                    transparent: true,
                    opacity: 0.93,
                    flatShading: false,
                    depthWrite: false
                });

                // Smooth sphere geometry
                const baseSphereGeo = new THREE.SphereGeometry(1, 14, 10);

                // Build 38 majestic fluffy cloud formations across the sky
                const cloudCount = 38;
                for (let i = 0; i < cloudCount; i++) {
                    const cloudFormation = new THREE.Group();
                    
                    const angle = Math.random() * Math.PI * 2;
                    const dist = 120 + Math.random() * (this.worldRadius - 180);
                    const cx = Math.cos(angle) * dist;
                    const cz = Math.sin(angle) * dist;
                    const cy = 180 + Math.random() * 95; // Towering altitude above mountains

                    cloudFormation.position.set(cx, cy, cz);

                    // Each cloud is assembled from 6 to 10 overlapping fluffy puffs
                    const puffCount = 6 + Math.floor(Math.random() * 5);
                    const cloudScale = 1.0 + Math.random() * 1.6;

                    for (let p = 0; p < puffCount; p++) {
                        const puffMesh = new THREE.Mesh(baseSphereGeo, this.cloudMat);
                        
                        const isCore = p < 3;
                        const puffRadius = (isCore ? (22 + Math.random() * 16) : (14 + Math.random() * 12)) * cloudScale;
                        
                        // Flatten base slightly for authentic cumulus cloud formation
                        puffMesh.scale.set(puffRadius * 1.25, puffRadius * 0.72, puffRadius * 1.15);
                        
                        const offsetX = (p - puffCount / 2) * (18 * cloudScale) + (Math.random() - 0.5) * 12;
                        const offsetY = (Math.random() - 0.5) * 8 + (isCore ? 4 : -2);
                        const offsetZ = (Math.random() - 0.5) * (24 * cloudScale);

                        puffMesh.position.set(offsetX, offsetY, offsetZ);
                        puffMesh.rotation.y = Math.random() * Math.PI;
                        cloudFormation.add(puffMesh);
                    }

                    cloudFormation.rotation.y = Math.random() * Math.PI * 2;
                    this.cloudGroup.add(cloudFormation);

                    this.clouds.push({
                        group: cloudFormation,
                        x: cx,
                        y: cy,
                        z: cz,
                        speed: this.windSpeed * (0.8 + Math.random() * 0.4),
                        rotSpeed: (Math.random() - 0.5) * 0.001
                    });
                }

                const activeScene = window.getActiveScene ? window.getActiveScene() : window.scene;
                if (activeScene) activeScene.add(this.cloudGroup);
            });
        }

        update(dt) {
            if (!this.cloudGroup || !this.clouds.length) return;

            // Wind drift
            const r = this.worldRadius;
            for (let i = 0; i < this.clouds.length; i++) {
                const c = this.clouds[i];
                c.x += c.speed * dt;
                c.z += c.speed * 0.35 * dt;
                c.group.rotation.y += c.rotSpeed * dt;

                // Infinite wrapping across the horizon
                if (c.x > r) c.x = -r;
                if (c.z > r) c.z = -r;

                c.group.position.x = c.x;
                c.group.position.z = c.z;
            }

            // Dynamic sky/sunset lighting tint for clouds
            if (this.cloudMat) {
                const nb = window.nightBlend || 0;
                if (nb < 0.15) {
                    // Daylight: pristine fluffy white with soft blue ambient underside
                    this.cloudMat.color.setHex(0xffffff);
                } else if (nb >= 0.15 && nb < 0.55) {
                    // Sunset / Golden Hour: warm peach and glowing amber edges
                    const t = (nb - 0.15) / 0.40;
                    this.cloudMat.color.setRGB(
                        1.0,
                        1.0 - t * 0.28,
                        1.0 - t * 0.45
                    );
                } else {
                    // Night: ethereal moonlit indigo-silver
                    const t = (nb - 0.55) / 0.45;
                    this.cloudMat.color.setRGB(
                        0.72 - t * 0.35,
                        0.76 - t * 0.35,
                        0.88 - t * 0.35
                    );
                }
            }
        }
    }

    // --------------------------------------------------------------------------
    // 7. SCREEN SHAKE & LOW HEALTH PULSE
    // --------------------------------------------------------------------------
    // 7. QUEST COMPASS & WAYPOINT HUD
    // --------------------------------------------------------------------------
    class QuestCompassHUD {
        constructor() {
            this.container = document.createElement('div');
            this.container.id = 'active-quest-compass';
            this.container.style.cssText = `
                position: fixed; top: 14px; left: 50%; transform: translateX(-50%);
                z-index: 15; display: flex; align-items: center; gap: 7px;
                padding: 5px 13px; background: rgba(5, 14, 24, 0.68);
                border: 1px solid rgba(128, 222, 234, 0.32); border-radius: 18px;
                color: #e0f7fa; font-family: 'Segoe UI', Tahoma, sans-serif;
                font-size: 12px; font-weight: 500; letter-spacing: 0.4px;
                box-shadow: 0 3px 14px rgba(0, 0, 0, 0.42); backdrop-filter: blur(5px);
                pointer-events: none; opacity: var(--hud-opacity, 0.92); transition: opacity 0.25s;
            `;
            this.container.innerHTML = `
                <span id="compass-arrow" style="display:inline-block; font-size:16px; color:#ffd783; transition:transform 0.15s ease-out;">▲</span>
                <span id="compass-text">Finding resonance...</span>
            `;
            document.body.appendChild(this.container);
            this.arrowEl = this.container.querySelector('#compass-arrow');
            this.textEl = this.container.querySelector('#compass-text');
        }

        update() {
            if (!window.gameStarted || !window.player || !window.camera || !window.getCurrentQuest) {
                this.container.style.display = 'none';
                return;
            }
            if (window.inventoryOpen || window.dlgActive || window.reviveModalActive) {
                this.container.style.display = 'none';
                return;
            }
            const quest = window.getCurrentQuest();
            if (!quest || !quest.getTargetPos) {
                this.container.style.display = 'none';
                return;
            }
            this.container.style.display = 'flex';
            const targetPos = quest.getTargetPos();
            if (!targetPos) {
                this.textEl.innerText = `${quest.chapter}: ${quest.name}`;
                this.arrowEl.style.display = 'none';
                return;
            }
            this.arrowEl.style.display = 'inline-block';
            const dx = targetPos.x - window.player.x;
            const dz = targetPos.z - window.player.z;
            const dist = Math.round(Math.hypot(dx, dz));

            const targetAngle = Math.atan2(dx, dz);
            const camDir = new window.THREE.Vector3();
            window.camera.getWorldDirection(camDir);
            const camAngle = Math.atan2(camDir.x, camDir.z);
            let diffAngle = targetAngle - camAngle;
            diffAngle = Math.atan2(Math.sin(diffAngle), Math.cos(diffAngle));

            const deg = -diffAngle * (180 / Math.PI);
            this.arrowEl.style.transform = `rotate(${deg}deg)`;

            const nearby = window.localizationManager ? window.localizationManager.t('compass_nearby') : 'Nearby';
            const unit = window.localizationManager ? window.localizationManager.t('distance_unit') : 'm';
            if (dist < 12) {
                this.textEl.innerHTML = `<strong style="color:#69f0ae;">🎯 ${quest.name} · ${nearby}</strong>`;
            } else {
                this.textEl.innerHTML = `<span style="color:#80deea;">${quest.chapter}: ${quest.name}</span> · <strong style="color:#ffd783;">${dist}${unit}</strong>`;
            }
        }
    }

    // --------------------------------------------------------------------------
    // 8. SCREEN FX & SHAKE
    // --------------------------------------------------------------------------
    let screenShakeIntensity = 0;
    function triggerScreenShake(amount = 0.25) {
        if (window.screenShakeEnabled === false) return;
        screenShakeIntensity = Math.min(0.6, screenShakeIntensity + amount);
    }

    function updateScreenFX(dt) {
        if (!window.camera || screenShakeIntensity <= 0.001) return;
        screenShakeIntensity = Math.max(0, screenShakeIntensity - dt * 2.5);
        window.camera.position.x += (Math.random() - 0.5) * screenShakeIntensity;
        window.camera.position.y += (Math.random() - 0.5) * screenShakeIntensity;
    }

    // --------------------------------------------------------------------------
    // 8. MULTI-LANGUAGE LOCALIZATION & SETTINGS MANAGER (11 LANGUAGES + AUDIO + CONTROLS)
    // --------------------------------------------------------------------------
    const I18N_DICTIONARIES = {
        en: {
            game_title: "ECHOES OF AETHEL",
            game_subtitle: "Choose how you want to explore the world. Progress autosaves in this browser.",
            god_mode: "God Simulator",
            god_mode_desc: "Free flight, godlike power, building, and world manipulation.",
            quest_mode: "Quest Game",
            quest_mode_desc: "Play the adventure as designed, with quests and normal progression.",
            training_mode: "Training Grounds",
            training_mode_desc: "Explore a practice island with movement, combat, market, and shrine trials.",
            battle_mode: "Battle Mode",
            battle_mode_desc: "Choose an opponent, arena, weapon, and armor before the fight.",
            paused_title: "PAUSED",
            paused_desc: "Game paused. Click anywhere to resume your adventure.",
            resume: "RESUME",
            reset_save: "Reset Saved Game",
            settings_btn: "⚙️ Settings",
            settings_title: "GAME SETTINGS",
            tab_settings: "Settings",
            tab_language: "Language",
            tab_audio: "Audio",
            tab_controls: "Controls",
            label_language: "Select Language",
            label_master_vol: "Master Volume",
            label_music_vol: "Music Volume",
            label_sfx_vol: "SFX Volume",
            label_mouse_sens: "Mouse Sensitivity",
            label_invert_y: "Invert Y-Axis",
            label_close: "Save & Close",
            revive_title: "FALLEN IN BATTLE",
            revive_desc: "The veil grows thin, but ancient magic can restore you right where you stand with full vitality!",
            revive_spot_btn: "✨ REVIVE ON SPOT",
            respawn_town_btn: "Respawn at Aethelhaven Town",
            day: "DAY",
            night: "NIGHT",
            weapon_prefix: "WEAPON",
            compass_objective: "OBJECTIVE",
            compass_nearby: "Nearby",
            distance_unit: "m",
            dialogue_hint_kb: "W / S to choose · Enter to confirm",
            dialogue_hint_touch: "Tap an option to choose it",
            controls_hint: "WASD: Move · Space: Jump · Left Click: Attack · O: Settings · M: Map · I: Bag"
        },
        zh: {
            game_title: "艾瑟尔的回响",
            game_subtitle: "选择你探索世界的方式。进度会自动保存在此浏览器中。",
            god_mode: "造物主模拟器",
            god_mode_desc: "自由飞行、造物神力、建筑搭建与世界重塑。",
            quest_mode: "冒险主线模式",
            quest_mode_desc: "按照原版设计体验奇幻冒险、任务探索与角色成长。",
            training_mode: "试炼修习场",
            training_mode_desc: "在独立的练习岛屿上熟悉移动、战斗、市场交易与神殿试炼。",
            battle_mode: "荣耀角斗场",
            battle_mode_desc: "在战斗前自由选择对手、竞技场、强力武器与护甲。",
            paused_title: "游戏已暂停",
            paused_desc: "冒险已暂停。点击任意位置继续你的征程。",
            resume: "继续冒险",
            reset_save: "重置存档数据",
            settings_btn: "⚙️ 游戏设置",
            settings_title: "游戏设置",
            tab_settings: "设置",
            tab_language: "语言",
            tab_audio: "音频",
            tab_controls: "操作",
            label_language: "选择语言",
            label_master_vol: "主音量",
            label_music_vol: "背景音乐",
            label_sfx_vol: "音效音量",
            label_mouse_sens: "视角灵敏度",
            label_invert_y: "垂直视角反转",
            label_close: "保存并关闭",
            revive_title: "力竭战死",
            revive_desc: "以太帷幕渐微，但古老的奇迹之力可让你在原地满状态复苏！",
            revive_spot_btn: "✨ 原地完全复活",
            respawn_town_btn: "在艾瑟尔港城镇重生",
            day: "白天",
            night: "黑夜",
            weapon_prefix: "当前武器",
            compass_objective: "当前目标",
            compass_nearby: "附近",
            distance_unit: "米",
            dialogue_hint_kb: "W / S 选择 · 回车确认",
            dialogue_hint_touch: "点击选项进行交谈",
            controls_hint: "WASD: 移动 · 空格: 跳跃 · 左键: 攻击 · O: 设置 · M: 地图 · I: 背包"
        },
        hi: {
            game_title: "एथेल की गूँज",
            game_subtitle: "चुनें कि आप दुनिया का अन्वेषण कैसे करना चाहते हैं। आपकी प्रगति इस ब्राउज़र में सहेज ली जाती है।",
            god_mode: "देव सिमुलेटर",
            god_mode_desc: "मुक्त उड़ान, असीम शक्ति, निर्माण और दुनिया को नियंत्रित करने की शक्ति।",
            quest_mode: "साहसिक खोज खेल",
            quest_mode_desc: "मूल कहानी, खोजों और प्रगति के साथ साहसिक यात्रा का आनंद लें।",
            training_mode: "प्रशिक्षण मैदान",
            training_mode_desc: "अभ्यास द्वीप पर आंदोलन, मुकाबला, व्यापार और मंदिर परीक्षण सीखें।",
            battle_mode: "युद्ध मोड",
            battle_mode_desc: "लड़ाई से पहले अपना प्रतिद्वंद्वी, युद्धक्षेत्र, हथियार और कवच चुनें।",
            paused_title: "खेल रुका हुआ है",
            paused_desc: "खेल रुक गया है। अपनी यात्रा जारी रखने के लिए कहीं भी क्लिक करें।",
            resume: "जारी रखें",
            reset_save: "प्रगति रीसेट करें",
            settings_btn: "⚙️ सेटिंग्स",
            settings_title: "खेल सेटिंग्स",
            tab_settings: "सेटिंग्स",
            tab_language: "भाषा",
            tab_audio: "ऑडियो",
            tab_controls: "नियंत्रण",
            label_language: "भाषा चुनें",
            label_master_vol: "मुख्य वॉल्यूम",
            label_music_vol: "संगीत वॉल्यूम",
            label_sfx_vol: "ध्वनि प्रभाव",
            label_mouse_sens: "माउस संवेदनशीलता",
            label_invert_y: "Y-अक्ष उल्टा करें",
            label_close: "सहेजें और बंद करें",
            revive_title: "युद्ध में गिरे",
            revive_desc: "प्राचीन जादू आपको पूरी शक्ति और ढाल के साथ यहीं पुनर्जीवित कर सकता है!",
            revive_spot_btn: "✨ इसी स्थान पर पुनर्जीवित हों",
            respawn_town_btn: "नगर में पुनर्जीवित हों",
            day: "दिन",
            night: "रात",
            weapon_prefix: "हथियार",
            compass_objective: "उद्देश्य",
            compass_nearby: "निकटवर्ती",
            distance_unit: "मी.",
            dialogue_hint_kb: "W / S चुनें · पुष्टि के लिए Enter दबाएं",
            dialogue_hint_touch: "चुनने के लिए विकल्प पर टैप करें",
            controls_hint: "WASD: चालें · Space: कूदें · Click: हमला · O: सेटिंग्स · M: नक्शा · I: बैग"
        },
        es: {
            game_title: "ECOS DE AETHEL",
            game_subtitle: "Elige cómo deseas explorar el mundo. El progreso se guarda automáticamente en este navegador.",
            god_mode: "Simulador Divino",
            god_mode_desc: "Vuelo libre, poder omnipotente, construcción y transformación del mundo.",
            quest_mode: "Juego de Aventura",
            quest_mode_desc: "Vive la aventura original con misiones, narrativa y progresión natural.",
            training_mode: "Campos de Entrenamiento",
            training_mode_desc: "Explora una isla de práctica con movimiento, combate, comercio y santuarios.",
            battle_mode: "Modo Batalla",
            battle_mode_desc: "Elige tu oponente, arena de combate, armas y armaduras antes de luchar.",
            paused_title: "EN PAUSA",
            paused_desc: "Partida pausada. Haz clic en cualquier lugar para reanudar tu viaje.",
            resume: "REANUDAR",
            reset_save: "Reiniciar Partida",
            settings_btn: "⚙️ Ajustes",
            settings_title: "AJUSTES DEL JUEGO",
            tab_settings: "Ajustes",
            tab_language: "Idioma",
            tab_audio: "Audio",
            tab_controls: "Controles",
            label_language: "Seleccionar Idioma",
            label_master_vol: "Volumen Principal",
            label_music_vol: "Volumen de Música",
            label_sfx_vol: "Efectos de Sonido",
            label_mouse_sens: "Sensibilidad del Ratón",
            label_invert_y: "Invertir Eje Y",
            label_close: "Guardar y Salir",
            revive_title: "CAÍDO EN COMBATE",
            revive_desc: "El velo se debilita, ¡pero la magia ancestral puede revivirte en el mismo lugar con salud completa!",
            revive_spot_btn: "✨ REVIVIR EN EL LUGAR",
            respawn_town_btn: "Reaparecer en la Aldea de Aethelhaven",
            day: "DÍA",
            night: "NOCHE",
            weapon_prefix: "ARMA",
            compass_objective: "OBJETIVO",
            compass_nearby: "Cerca",
            distance_unit: "m",
            dialogue_hint_kb: "W / S para elegir · Enter para confirmar",
            dialogue_hint_touch: "Toca una opción para elegir",
            controls_hint: "WASD: Mover · Espacio: Saltar · Clic: Atacar · O: Ajustes · M: Mapa · I: Inventario"
        },
        ar: {
            game_title: "أصداء أيثيل",
            game_subtitle: "اختر طريقتك في استكشاف العالم. يتم حفظ تقدمك تلقائياً في هذا المتصفح.",
            god_mode: "محاكي الإله",
            god_mode_desc: "طيران حر، قدرات خارقة، بناء وتشكيل العالم بلا حدود.",
            quest_mode: "لعبة المغامرة",
            quest_mode_desc: "عش المغامرة المصممة مع المهام وتطور الشخصية الطبيعي.",
            training_mode: "ساحة التدريب",
            training_mode_desc: "استكشف جزيرة تدريبية لإتقان الحركة والقتال والتجارة وتجارب المزارات.",
            battle_mode: "طور المعركة",
            battle_mode_desc: "اختر خصمك، الحلبة، الأسلحة والدروع قبل انطلاق النزال.",
            paused_title: "تم الإيقاف مؤقتاً",
            paused_desc: "اللعبة متوقفة. انقر في أي مكان لمواصلة مغامرتك.",
            resume: "استئناف",
            reset_save: "إعادة تعيين الحفظ",
            settings_btn: "⚙️ الإعدادات",
            settings_title: "إعدادات اللعبة",
            tab_settings: "الإعدادات",
            tab_language: "اللغة",
            tab_audio: "الصوت",
            tab_controls: "التحكم",
            label_language: "اختر اللغة",
            label_master_vol: "مستوى الصوت العام",
            label_music_vol: "صوت الموسيقى",
            label_sfx_vol: "المؤثرات الصوتية",
            label_mouse_sens: "حساسية الماوس",
            label_invert_y: "عكس محور Y",
            label_close: "حفظ وإغلاق",
            revive_title: "سقطت في المعركة",
            revive_desc: "الستر القديم يضعف، لكن السحر القديم يمكنه إحياؤك في مكانك بكامل صحتك!",
            revive_spot_btn: "✨ إحياء في المكان",
            respawn_town_btn: "البعث في بلدة أيثيلهافن",
            day: "النهار",
            night: "الليل",
            weapon_prefix: "السلاح",
            compass_objective: "الهدف",
            compass_nearby: "قريب",
            distance_unit: "م",
            dialogue_hint_kb: "W / S للاختيار · Enter للتأكيد",
            dialogue_hint_touch: "المس الخيار للاختيار",
            controls_hint: "WASD: تحرك · Space: قفز · Left Click: هجوم · O: الإعدادات · M: الخريطة · I: الحقيبة"
        },
        he: {
            game_title: "הדי את'ל",
            game_subtitle: "בחר כיצד לחקור את העולם. ההתקדמות נשמרת אוטומטית בדפדפן זה.",
            god_mode: "סימולטור אלוהי",
            god_mode_desc: "תעופה חופשית, כוחות על, בנייה ועיצוב העולם ללא הגבלה.",
            quest_mode: "מצב הרפתקה",
            quest_mode_desc: "חווה את ההרפתקה המקורית עם משימות והתקדמות מלאה.",
            training_mode: "שדות אימונים",
            training_mode_desc: "חקור אי אימונים מיוחד לתרגול תנועה, קרב, מסחר ומקדשים.",
            battle_mode: "מצב קרב",
            battle_mode_desc: "בחר יריב, זירה, כלי נשק ושריון לפני הקרב.",
            paused_title: "מושהה",
            paused_desc: "המשחק מושהה. לחץ בכל מקום כדי להמשיך במסע שלך.",
            resume: "המשך",
            reset_save: "איפוס שמירה",
            settings_btn: "⚙️ הגדרות",
            settings_title: "הגדרות המשחק",
            tab_settings: "הגדרות",
            tab_language: "שפה",
            tab_audio: "שמע",
            tab_controls: "מקשים",
            label_language: "בחר שפה",
            label_master_vol: "עוצמת שמע ראשית",
            label_music_vol: "עוצמת מוזיקה",
            label_sfx_vol: "אפקטים קוליים",
            label_mouse_sens: "רגישות עכבר",
            label_invert_y: "היפוך ציר Y",
            label_close: "שמור וסגור",
            revive_title: "נפלת בקרב",
            revive_desc: "הקסם העתיק יכול להחיות אותך בדיוק במקומך עם בריאות מלאה!",
            revive_spot_btn: "✨ החייאה במקום",
            respawn_town_btn: "חזרה לעיירה את'להייבן",
            day: "יום",
            night: "לילה",
            weapon_prefix: "נשק",
            compass_objective: "יעד",
            compass_nearby: "קרוב",
            distance_unit: "מ'",
            dialogue_hint_kb: "W / S לבחירה · Enter לאישור",
            dialogue_hint_touch: "הקש על אפשרות לבחירה",
            controls_hint: "WASD: תנועה · Space: קפיצה · Click: תקיפה · O: הגדרות · M: מפה · I: תיק"
        },
        fr: {
            game_title: "ÉCHOS D'AETHEL",
            game_subtitle: "Choisissez votre façon d'explorer le monde. Votre progression est enregistrée dans ce navigateur.",
            god_mode: "Simulateur Divin",
            god_mode_desc: "Vol libre, puissance divine, construction et façonnage du monde.",
            quest_mode: "Jeu d'Aventure",
            quest_mode_desc: "Vivez l'aventure comme prévue, avec quêtes scénarisées et progression naturelle.",
            training_mode: "Terrains d'Entraînement",
            training_mode_desc: "Explorez une île d'entraînement avec didacticiels de combat, commerce et sanctuaires.",
            battle_mode: "Mode Bataille",
            battle_mode_desc: "Choisissez votre adversaire, arène, arme et armure avant le combat.",
            paused_title: "EN PAUSE",
            paused_desc: "Partie en pause. Cliquez n'importe où pour reprendre votre périple.",
            resume: "REPRENDRE",
            reset_save: "Réinitialiser la Sauvegarde",
            settings_btn: "⚙️ Paramètres",
            settings_title: "PARAMÈTRES DU JEU",
            tab_settings: "Paramètres",
            tab_language: "Langue",
            tab_audio: "Audio",
            tab_controls: "Commandes",
            label_language: "Sélectionner la langue",
            label_master_vol: "Volume Général",
            label_music_vol: "Volume de la Musique",
            label_sfx_vol: "Effets Sonores",
            label_mouse_sens: "Sensibilité Souris",
            label_invert_y: "Inverser l'Axe Y",
            label_close: "Enregistrer et Fermer",
            revive_title: "TOMBÉ AU COMBAT",
            revive_desc: "Le voile s'étiole, mais la magie ancienne peut vous ressusciter sur place avec vitalité maximale !",
            revive_spot_btn: "✨ RESSUSCITER SUR PLACE",
            respawn_town_btn: "Réapparaître à Aethelhaven",
            day: "JOUR",
            night: "NUIT",
            weapon_prefix: "ARME",
            compass_objective: "OBJECTIF",
            compass_nearby: "Proche",
            distance_unit: "m",
            dialogue_hint_kb: "W / S pour choisir · Entrée pour confirmer",
            dialogue_hint_touch: "Touchez une option pour choisir",
            controls_hint: "WASD: Déplacer · Espace: Sauter · Clic: Attaquer · O: Paramètres · M: Carte · I: Sac"
        },
        bn: {
            game_title: "ইথেলের প্রতিধ্বনি",
            game_subtitle: "বিশ্বটি কীভাবে অন্বেষণ করতে চান তা বেছে নিন। আপনার অগ্রগতি এই ব্রাউজারে সংরক্ষিত হয়।",
            god_mode: "ঈশ্বর সিমুলেটর",
            god_mode_desc: "উন্মুক্ত উড্ডয়ন, ঐশ্বরিক ক্ষমতা, নির্মাণ ও বিশ্ব পরিবর্তনের শক্তি।",
            quest_mode: "রোমাঞ্চকর অনুসন্ধান",
            quest_mode_desc: "মূল অভিযানের মতো অনুসন্ধান, গল্প ও অগ্রগতির অভিজ্ঞতা নিন।",
            training_mode: "প্রশিক্ষণ প্রাঙ্গণ",
            training_mode_desc: "অনুশীলন দ্বীপে চলাচল, যুদ্ধ, বাণিজ্য ও মন্দিরের পরীক্ষা শিখুন।",
            battle_mode: "যুদ্ধ মোড",
            battle_mode_desc: "লড়াইয়ের পূর্বে প্রতিদ্বন্দ্বী, ময়দান, অস্ত্র ও বর্ম নির্বাচন করুন।",
            paused_title: "খেলা স্থগিত",
            paused_desc: "খেলা বিরতি হয়েছে। অভিযান চালিয়ে যেতে যেকোনো স্থানে ক্লিক করুন।",
            resume: "পুনরায় শুরু",
            reset_save: "সংরক্ষণ রিসেট করুন",
            settings_btn: "⚙️ সেটিংস",
            settings_title: "গেম সেটিংস",
            tab_settings: "সেটিংস",
            tab_language: "ভাষা",
            tab_audio: "অডিও",
            tab_controls: "নিয়ন্ত্রণ",
            label_language: "ভাষা নির্বাচন করুন",
            label_master_vol: "প্রধান ভলিউম",
            label_music_vol: "সঙ্গীত ভলিউম",
            label_sfx_vol: "শব্দ প্রভাব",
            label_mouse_sens: "মাউস সংবেদনশীলতা",
            label_invert_y: "উল্টো Y-অক্ষ",
            label_close: "সংরক্ষণ ও বন্ধ করুন",
            revive_title: "যুদ্ধে পতন",
            revive_desc: "প্রাচীন জাদু আপনাকে সম্পূর্ণ স্বাস্থ্য ও ঢাল সহ এই স্থানেই পুনরুজ্জীবিত করতে পারে!",
            revive_spot_btn: "✨ এখানেই পুনর্জীবন লাভ করুন",
            respawn_town_btn: "এথেলহ্যাভেন শহরে পুনর্জন্ম নিন",
            day: "দিন",
            night: "রাত",
            weapon_prefix: "অস্ত্র",
            compass_objective: "উদ্দেশ্য",
            compass_nearby: "নিকটস্থ",
            distance_unit: "মি.",
            dialogue_hint_kb: "W / S বেছে নিতে · Enter নিশ্চিত করতে",
            dialogue_hint_touch: "বেছে নিতে বিকল্পে স্পর্শ করুন",
            controls_hint: "WASD: চলন · Space: লাফ · Left Click: আক্রমণ · O: সেটিংস · M: মানচিত্র · I: থলি"
        },
        pt: {
            game_title: "ECOS DE AETHEL",
            game_subtitle: "Escolha como deseja explorar o mundo. O progresso é salvo automaticamente neste navegador.",
            god_mode: "Simulador Divino",
            god_mode_desc: "Voo livre, poder divino, construção e manipulação ilimitada do mundo.",
            quest_mode: "Jogo de Aventura",
            quest_mode_desc: "Viva a aventura original com missões, história e progressão balanceada.",
            training_mode: "Campos de Treino",
            training_mode_desc: "Explore uma ilha de prática com movimentação, combate, mercado e templos.",
            battle_mode: "Modo de Batalha",
            battle_mode_desc: "Escolha o oponente, arena, armas e armadura antes da batalha.",
            paused_title: "PAUSADO",
            paused_desc: "Jogo pausado. Clique em qualquer lugar para retomar a aventura.",
            resume: "RETOMAR",
            reset_save: "Redefinir Progresso",
            settings_btn: "⚙️ Configurações",
            settings_title: "CONFIGURAÇÕES DO JOGO",
            tab_settings: "Configurações",
            tab_language: "Idioma",
            tab_audio: "Áudio",
            tab_controls: "Controles",
            label_language: "Selecionar Idioma",
            label_master_vol: "Volume Geral",
            label_music_vol: "Volume da Música",
            label_sfx_vol: "Efeitos Sonoros",
            label_mouse_sens: "Sensibilidade do Mouse",
            label_invert_y: "Inverter Eixo Y",
            label_close: "Salvar e Fechar",
            revive_title: "DERROTADO EM BATALHA",
            revive_desc: "O véu enfraquece, mas magia ancestral pode revivê-lo aqui mesmo com vida completa!",
            revive_spot_btn: "✨ REVIVER NO LOCAL",
            respawn_town_btn: "Renascer na Vila de Aethelhaven",
            day: "DIA",
            night: "NOITE",
            weapon_prefix: "ARMA",
            compass_objective: "OBJETIVO",
            compass_nearby: "Próximo",
            distance_unit: "m",
            dialogue_hint_kb: "W / S para escolher · Enter para confirmar",
            dialogue_hint_touch: "Toque em uma opção para escolher",
            controls_hint: "WASD: Mover · Espaço: Pular · Clique: Atacar · O: Configurações · M: Mapa · I: Mochila"
        },
        id: {
            game_title: "GEMA AETHEL",
            game_subtitle: "Pilih cara Anda menjelajahi dunia. Kemajuan tersimpan secara otomatis di peramban ini.",
            god_mode: "Simulator Dewa",
            god_mode_desc: "Terbang bebas, kekuatan mahakuasa, membangun, dan membentuk dunia sesuka hati.",
            quest_mode: "Petualangan Utama",
            quest_mode_desc: "Nikmati petualangan sesuai alur dengan misi cerita dan perkembangan alami.",
            training_mode: "Arena Latihan",
            training_mode_desc: "Jelajahi pulau latihan dengan panduan gerakan, tempur, pasar, dan kuil suci.",
            battle_mode: "Mode Pertempuran",
            battle_mode_desc: "Pilih lawan, arena, senjata, dan zirah pelindung sebelum bertarung.",
            paused_title: "JEDA",
            paused_desc: "Permainan dijeda. Klik di mana saja untuk melanjutkan petualangan.",
            resume: "LANJUTKAN",
            reset_save: "Atur Ulang Simpanan",
            settings_btn: "⚙️ Pengaturan",
            settings_title: "PENGATURAN GAME",
            tab_settings: "Pengaturan",
            tab_language: "Bahasa",
            tab_audio: "Audio",
            tab_controls: "Kontrol",
            label_language: "Pilih Bahasa",
            label_master_vol: "Volume Utama",
            label_music_vol: "Volume Musik",
            label_sfx_vol: "Efek Suara",
            label_mouse_sens: "Sensitivitas Mouse",
            label_invert_y: "Balikkan Sumbu Y",
            label_close: "Simpan & Tutup",
            revive_title: "GUGUR DALAM TEMPUR",
            revive_desc: "Kekuatan kuno dapat membangkitkan Anda kembali di tempat ini dengan kesehatan penuh!",
            revive_spot_btn: "✨ BANGKIT DI TEMPAT",
            respawn_town_btn: "Bangkit di Kota Aethelhaven",
            day: "SIANG",
            night: "MALAM",
            weapon_prefix: "SENJATA",
            compass_objective: "TARGET",
            compass_nearby: "Sekitar",
            distance_unit: "m",
            dialogue_hint_kb: "W / S untuk memilih · Enter untuk konfirmasi",
            dialogue_hint_touch: "Ketuk opsi untuk memilih",
            controls_hint: "WASD: Bergerak · Spasi: Lompat · Klik: Serang · O: Pengaturan · M: Peta · I: Tas"
        },
        ur: {
            game_title: "ایتھیل کی بازگشت",
            game_subtitle: "منتخب کریں کہ آپ دنیا کو کیسے دریافت کرنا چاہتے ہیں۔ آپ کی پیش رفت اس براؤزر میں خودکار طور پر محفوظ ہوتی ہے۔",
            god_mode: "خدا سمیلیٹر",
            god_mode_desc: "آزاد پرواز، لامحدود طاقت، تعمیر اور دنیا کو اپنی مرضی سے بدلنے کی صلاحیت۔",
            quest_mode: "مہم جوئی گیم",
            quest_mode_desc: "اصل ڈیزائن کے مطابق مشنز، کہانی اور متوازن ترقی کے ساتھ مہم جوئی کریں۔",
            training_mode: "تربیتی میدان",
            training_mode_desc: "مشق کے جزیرے پر نقل و حرکت، لڑائی، تجارت اور زیارت گاہوں کے ٹرائلز سیکھیں۔",
            battle_mode: "جنگی موڈ",
            battle_mode_desc: "لڑائی سے پہلے حریف، میدان جنگ، ہتھیار اور بکتر کا انتخاب کریں۔",
            paused_title: "کھیل روک دیا گیا ہے",
            paused_desc: "کھیل عارضی طور پر رکا ہوا ہے۔ اپنا سفر جاری رکھنے کے لیے کہیں بھی کلک کریں۔",
            resume: "جاری رکھیں",
            reset_save: "پیش رفت دوبارہ ترتیب دیں",
            settings_btn: "⚙️ ترتیبات",
            settings_title: "کھیل کی ترتیبات",
            tab_settings: "ترتیبات",
            tab_language: "زبان",
            tab_audio: "آواز",
            tab_controls: "کنٹرولز",
            label_language: "زبان منتخب کریں",
            label_master_vol: "مرکزی آواز",
            label_music_vol: "موسیقی کی آواز",
            label_sfx_vol: "صوتی اثرات",
            label_mouse_sens: "ماؤس کی حساسیت",
            label_invert_y: "Y-محور الٹ کریں",
            label_close: "محفوظ کریں اور بند کریں",
            revive_title: "معرکے میں شکست",
            revive_desc: "قدیم جادو آپ کو مکمل طاقت اور حفاظتی ڈھال کے ساتھ اسی مقام پر زندہ کر سکتا ہے!",
            revive_spot_btn: "✨ اسی جگہ دوبارہ زندہ ہوں",
            respawn_town_btn: "ایتھیل ہیون قصبے میں دوبارہ پیدا ہوں",
            day: "دن",
            night: "رات",
            weapon_prefix: "ہتھیار",
            compass_objective: "مقصد",
            compass_nearby: "قریبی",
            distance_unit: "میٹر",
            dialogue_hint_kb: "W / S منتخب کرنے کے لیے · تصدیق کے لیے Enter دبائیں",
            dialogue_hint_touch: "منتخب کرنے کے لیے آپشن پر ٹیپ کریں",
            controls_hint: "WASD: حرکت · Space: چھلانگ · Left Click: حملہ · O: ترتیبات · M: نقشہ · I: بستہ"
        }
    };

    const I18N_CONFIG = {
        en: { name: 'English', native: 'English', flag: '🇺🇸', dir: 'ltr' },
        zh: { name: 'Mandarin Chinese', native: '简体中文', flag: '🇨🇳', dir: 'ltr' },
        hi: { name: 'Hindi', native: 'हिन्दी', flag: '🇮🇳', dir: 'ltr' },
        es: { name: 'Spanish', native: 'Español', flag: '🇪🇸', dir: 'ltr' },
        ar: { name: 'Modern Standard Arabic', native: 'العربية', flag: '🇸🇦', dir: 'rtl' },
        he: { name: 'Hebrew', native: 'עברית', flag: '🇮🇱', dir: 'rtl' },
        fr: { name: 'French', native: 'Français', flag: '🇫🇷', dir: 'ltr' },
        bn: { name: 'Bengali', native: 'বাংলা', flag: '🇧🇩', dir: 'ltr' },
        pt: { name: 'Portuguese', native: 'Português', flag: '🇵🇹', dir: 'ltr' },
        id: { name: 'Indonesian', native: 'Bahasa Indonesia', flag: '🇮🇩', dir: 'ltr' },
        ur: { name: 'Urdu', native: 'اردو', flag: '🇵🇰', dir: 'rtl' }
    };

    class LocalizationAndSettingsManager {
        constructor() {
            this.currentLang = localStorage.getItem('aethel_language') || 'en';
            if (!I18N_DICTIONARIES[this.currentLang]) this.currentLang = 'en';

            // Audio & Voice prefs
            this.masterVol = parseFloat(localStorage.getItem('aethel_master_vol') || '0.85');
            this.musicVol = parseFloat(localStorage.getItem('aethel_music_vol') || '0.78');
            this.sfxVol = parseFloat(localStorage.getItem('aethel_sfx_vol') || '0.85');
            this.voiceVol = parseFloat(localStorage.getItem('aethel_voice_vol') || '0.88');
            this.musicEnabled = localStorage.getItem('aethel_music_enabled') !== 'false';
            this.voiceMode = localStorage.getItem('aethel_voice_mode') || 'natural'; // 'natural' | 'rpg_synth' | 'off'
            this.ambientChatter = localStorage.getItem('aethel_ambient_chatter') !== 'false';

            // Controls prefs
            this.mouseSens = parseFloat(localStorage.getItem('aethel_mouse_sens') || '1.0');
            this.invertY = localStorage.getItem('aethel_invert_y') === 'true';

            // HUD / UI clutter & visibility prefs
            const savedHud = (() => {
                try { return JSON.parse(localStorage.getItem('aethel_hud_prefs') || '{}'); } catch (e) { return {}; }
            })();
            this.hudPrefs = Object.assign({
                minimalHud: false,
                showQuestLog: true,
                showCompass: true,
                showMinimap: true,
                showClock: true,
                showControlsHint: false, // Less annoying by default (H still shows full guide)
                showCrosshair: true,
                showDamageText: true,
                showSpeechBubbles: true,
                screenShake: true,
                hudOpacity: 0.90
            }, savedHud);

            this.activeTab = 'hud';
            this.modalEl = null;
            this.audioHandle = null;
            this.bgmHandle = null;
            this.controlsHandle = null;
            this.nowPlayingTimer = null;

            this.initDOM();
            this.applyLanguage(this.currentLang);
            this.applyHudPrefs();
            this.applyVoicePrefs();
            this.bindGlobalEvents();
        }

        t(key) {
            const dict = I18N_DICTIONARIES[this.currentLang] || I18N_DICTIONARIES.en;
            return dict[key] || I18N_DICTIONARIES.en[key] || key;
        }

        bindEngineHandles(audioHandle, bgmHandle, controlsHandle) {
            this.audioHandle = audioHandle;
            this.bgmHandle = bgmHandle;
            this.controlsHandle = controlsHandle;
            this.applyAudioAndControls();
            this.applyVoicePrefs();
        }

        saveHudPrefs() {
            try { localStorage.setItem('aethel_hud_prefs', JSON.stringify(this.hudPrefs)); } catch (e) {}
        }

        applyHudPrefs() {
            const p = this.hudPrefs;
            const b = document.body;
            b.classList.toggle('hud-minimal', !!p.minimalHud);
            b.classList.toggle('hud-hide-quest', !p.showQuestLog);
            b.classList.toggle('hud-hide-compass', !p.showCompass);
            b.classList.toggle('hud-hide-minimap', !p.showMinimap);
            b.classList.toggle('hud-hide-clock', !p.showClock);
            b.classList.toggle('hud-hide-controls', !p.showControlsHint);
            b.classList.toggle('hud-hide-crosshair', !p.showCrosshair);
            b.classList.toggle('hud-hide-damage', !p.showDamageText);
            b.classList.toggle('hud-hide-bubbles', !p.showSpeechBubbles);
            document.documentElement.style.setProperty('--hud-opacity', String(p.hudOpacity));
            window.screenShakeEnabled = !!p.screenShake;
        }

        applyVoicePrefs() {
            window.voiceMode = this.voiceMode;
            window.voiceVolume = this.voiceVol;
            window.ambientChatterEnabled = this.ambientChatter;
            if (typeof window.setSpeechEnabled === 'function') {
                window.setSpeechEnabled(this.voiceMode !== 'off');
            }
            if (this.voiceMode !== 'natural' && typeof window.stopSpeech === 'function') {
                window.stopSpeech();
            }
        }

        initDOM() {
            if (document.getElementById('game-settings-modal')) return;

            const modal = document.createElement('div');
            modal.id = 'game-settings-modal';
            modal.style.cssText = `
                position: fixed; inset: 0; z-index: 1000000; display: none;
                align-items: center; justify-content: center; padding: 16px;
                background: rgba(3, 7, 14, 0.84); backdrop-filter: blur(12px);
                color: #e0f7fa; font-family: 'Segoe UI', Tahoma, sans-serif;
                cursor: default; pointer-events: auto; box-sizing: border-box;
            `;

            let langButtonsHtml = '';
            for (const [code, info] of Object.entries(I18N_CONFIG)) {
                langButtonsHtml += `
                    <button type="button" class="lang-select-btn" data-lang="${code}" style="
                        display: flex; flex-direction: column; align-items: center; justify-content: center;
                        padding: 9px 7px; border-radius: 8px; border: 1px solid rgba(128,222,234,0.28);
                        background: rgba(10,25,38,0.7); color: #e0f7fa; cursor: pointer;
                        transition: all 0.15s ease; font-family: inherit;
                    ">
                        <span style="font-size: 20px; line-height: 1.2;">${info.flag}</span>
                        <span style="font-size: 12.5px; font-weight: bold; margin-top: 3px; color: #80deea;">${info.native}</span>
                        <span style="font-size: 10px; color: #90a4ae;">${info.name}</span>
                    </button>
                `;
            }

            const toggleRow = (id, label, desc, checked) => `
                <label style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:8px 10px; border-radius:7px; background:rgba(128,222,234,0.05); border:1px solid rgba(128,222,234,0.12); cursor:pointer;">
                    <div>
                        <div style="font-size:13px; font-weight:600; color:#e0f7fa;">${label}</div>
                        ${desc ? `<div style="font-size:11px; color:#90a4ae;">${desc}</div>` : ''}
                    </div>
                    <input type="checkbox" id="${id}" ${checked ? 'checked' : ''} style="width:18px; height:18px; accent-color:#80deea; cursor:pointer;">
                </label>
            `;

            modal.innerHTML = `
                <div id="settings-card" style="
                    width: min(660px, 95vw); max-height: 88vh; overflow-y: auto;
                    background: linear-gradient(150deg, rgba(8, 20, 32, 0.98), rgba(14, 11, 26, 0.98));
                    border: 1.5px solid rgba(128,222,234,0.65); border-radius: 14px; padding: 22px;
                    box-shadow: 0 18px 55px rgba(0,0,0,0.85), 0 0 32px rgba(0,229,255,0.18);
                    box-sizing: border-box; display: flex; flex-direction: column; gap: 16px;
                ">
                    <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(128,222,234,0.22); padding-bottom: 10px;">
                        <h2 id="settings-modal-title" style="margin: 0; color: #ffd783; font-size: 20px; letter-spacing: 1.5px; display: flex; align-items: center; gap: 8px;">
                            ⚙️ GAME SETTINGS
                        </h2>
                        <button type="button" id="settings-close-x" style="
                            background: transparent; border: none; color: #80deea; font-size: 22px;
                            cursor: pointer; line-height: 1; padding: 0 4px;
                        ">✕</button>
                    </div>

                    <!-- CLEAN TAB BAR -->
                    <div id="settings-tabs" style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="settings-tab-btn" data-tab="hud" style="flex:1; min-width:110px; padding:9px 10px; border-radius:8px; border:1px solid #ffd783; background:rgba(255,215,131,0.16); color:#ffd783; font-weight:bold; font-size:12.5px; cursor:pointer;">🖥️ HUD &amp; UI</button>
                        <button type="button" class="settings-tab-btn" data-tab="audio" style="flex:1; min-width:110px; padding:9px 10px; border-radius:8px; border:1px solid rgba(128,222,234,0.3); background:rgba(10,25,38,0.6); color:#b2ebf2; font-weight:bold; font-size:12.5px; cursor:pointer;">🎵 Music &amp; Audio</button>
                        <button type="button" class="settings-tab-btn" data-tab="voices" style="flex:1; min-width:110px; padding:9px 10px; border-radius:8px; border:1px solid rgba(128,222,234,0.3); background:rgba(10,25,38,0.6); color:#b2ebf2; font-weight:bold; font-size:12.5px; cursor:pointer;">🗣️ Voices</button>
                        <button type="button" class="settings-tab-btn" data-tab="controls" style="flex:1; min-width:110px; padding:9px 10px; border-radius:8px; border:1px solid rgba(128,222,234,0.3); background:rgba(10,25,38,0.6); color:#b2ebf2; font-weight:bold; font-size:12.5px; cursor:pointer;">🎮 Controls &amp; Lang</button>
                    </div>

                    <!-- TAB 1: HUD & UI TOGGLES -->
                    <div class="settings-tab-pane" data-pane="hud" style="display:flex; flex-direction:column; gap:10px;">
                        ${toggleRow('chk-hud-minimal', '✨ Minimal / Cinematic HUD (Shortcut: U)', 'Hides non-essential HUD overlays for pure immersion', this.hudPrefs.minimalHud)}
                        <div style="background: rgba(4,12,20,0.55); padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(128,222,234,0.15);">
                            <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                                <span>HUD Opacity</span>
                                <strong id="val-hud-opacity" style="color:#ffd783;">${Math.round(this.hudPrefs.hudOpacity * 100)}%</strong>
                            </div>
                            <input type="range" id="slider-hud-opacity" min="0.35" max="1.0" step="0.05" value="${this.hudPrefs.hudOpacity}" style="width:100%; accent-color:#80deea; cursor:pointer;">
                        </div>
                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:8px;">
                            ${toggleRow('chk-hud-quest', 'Quest Log Panel', '', this.hudPrefs.showQuestLog)}
                            ${toggleRow('chk-hud-compass', 'Top Quest Compass', '', this.hudPrefs.showCompass)}
                            ${toggleRow('chk-hud-minimap', 'Minimap Radar', '', this.hudPrefs.showMinimap)}
                            ${toggleRow('chk-hud-clock', 'Day / Night Clock', '', this.hudPrefs.showClock)}
                            ${toggleRow('chk-hud-controls', 'Bottom-Left Controls Hint', '', this.hudPrefs.showControlsHint)}
                            ${toggleRow('chk-hud-crosshair', 'Center Crosshair', '', this.hudPrefs.showCrosshair)}
                            ${toggleRow('chk-hud-damage', 'Floating Damage Numbers', '', this.hudPrefs.showDamageText)}
                            ${toggleRow('chk-hud-bubbles', 'Villager Speech Bubbles', '', this.hudPrefs.showSpeechBubbles)}
                            ${toggleRow('chk-hud-shake', 'Combat Screen Shake', '', this.hudPrefs.screenShake)}
                        </div>
                    </div>

                    <!-- TAB 2: 128-BAR MUSIC & AUDIO -->
                    <div class="settings-tab-pane" data-pane="audio" style="display:none; flex-direction:column; gap:12px;">
                        <div style="background: rgba(8,28,40,0.65); padding: 12px 14px; border-radius: 9px; border: 1px solid rgba(255,215,131,0.32); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;">
                            <div>
                                <div style="font-size:11px; color:#ffd783; letter-spacing:1px; text-transform:uppercase;">🎼 128-Bar Dynamic Symphonic Score</div>
                                <div id="music-now-playing" style="font-size:13px; color:#e0f7fa; margin-top:3px;">Movement I · Bar 1 / 128</div>
                            </div>
                            <button type="button" id="btn-next-movement" style="padding:7px 12px; border-radius:6px; border:1px solid #80deea; background:rgba(128,222,234,0.12); color:#80deea; font-size:12px; font-weight:bold; cursor:pointer;">⏭ Next Movement</button>
                        </div>
                        ${toggleRow('chk-music-enabled', 'Enable 128-Bar Dynamic Soundtrack', 'Orchestral piano, harp, strings, flute, horns & percussion', this.musicEnabled)}
                        <div style="background: rgba(4, 12, 20, 0.6); padding: 14px 16px; border-radius: 8px; border: 1px solid rgba(128,222,234,0.18); display: flex; flex-direction: column; gap: 11px;">
                            <div>
                                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                                    <span id="label-master-vol">Master Volume</span>
                                    <strong id="val-master-vol" style="color:#ffd783;">${Math.round(this.masterVol * 100)}%</strong>
                                </div>
                                <input type="range" id="slider-master-vol" min="0" max="1" step="0.02" value="${this.masterVol}" style="width:100%; accent-color:#80deea; cursor:pointer;">
                            </div>
                            <div>
                                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                                    <span id="label-music-vol">Music Volume</span>
                                    <strong id="val-music-vol" style="color:#ffd783;">${Math.round(this.musicVol * 100)}%</strong>
                                </div>
                                <input type="range" id="slider-music-vol" min="0" max="1" step="0.02" value="${this.musicVol}" style="width:100%; accent-color:#80deea; cursor:pointer;">
                            </div>
                            <div>
                                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                                    <span id="label-sfx-vol">SFX Volume</span>
                                    <strong id="val-sfx-vol" style="color:#ffd783;">${Math.round(this.sfxVol * 100)}%</strong>
                                </div>
                                <input type="range" id="slider-sfx-vol" min="0" max="1" step="0.02" value="${this.sfxVol}" style="width:100%; accent-color:#80deea; cursor:pointer;">
                            </div>
                        </div>
                    </div>

                    <!-- TAB 3: CHARACTER VOICES -->
                    <div class="settings-tab-pane" data-pane="voices" style="display:none; flex-direction:column; gap:12px;">
                        <div style="background: rgba(4,12,20,0.6); padding: 14px; border-radius: 8px; border: 1px solid rgba(128,222,234,0.18); display:flex; flex-direction:column; gap:10px;">
                            <div style="font-size:12.5px; font-weight:bold; color:#80deea;">Character Voice Style (27 Unique NPC Cast Profiles)</div>
                            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(165px, 1fr)); gap:8px;">
                                <button type="button" class="voice-mode-btn" data-vmode="natural" style="padding:10px; border-radius:8px; border:1px solid rgba(128,222,234,0.35); background:rgba(10,25,38,0.7); color:#e0f7fa; cursor:pointer; text-align:left;">
                                    <div style="font-weight:bold; font-size:13px;">🎙️ Natural Speech</div>
                                    <div style="font-size:11px; color:#9ebbc2; margin-top:3px;">Multi-voice human casting with natural phrasing &amp; pauses</div>
                                </button>
                                <button type="button" class="voice-mode-btn" data-vmode="rpg_synth" style="padding:10px; border-radius:8px; border:1px solid rgba(128,222,234,0.35); background:rgba(10,25,38,0.7); color:#e0f7fa; cursor:pointer; text-align:left;">
                                    <div style="font-weight:bold; font-size:13px;">🎶 RPG Formant Voices</div>
                                    <div style="font-size:11px; color:#9ebbc2; margin-top:3px;">Expressive Zelda-style vocal synth (zero AI TTS)</div>
                                </button>
                                <button type="button" class="voice-mode-btn" data-vmode="off" style="padding:10px; border-radius:8px; border:1px solid rgba(128,222,234,0.35); background:rgba(10,25,38,0.7); color:#e0f7fa; cursor:pointer; text-align:left;">
                                    <div style="font-weight:bold; font-size:13px;">🔇 Voices Off</div>
                                    <div style="font-size:11px; color:#9ebbc2; margin-top:3px;">Clean silent dialogue text only</div>
                                </button>
                            </div>
                            <div>
                                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                                    <span>Voice Volume</span>
                                    <strong id="val-voice-vol" style="color:#ffd783;">${Math.round(this.voiceVol * 100)}%</strong>
                                </div>
                                <input type="range" id="slider-voice-vol" min="0" max="1" step="0.02" value="${this.voiceVol}" style="width:100%; accent-color:#80deea; cursor:pointer;">
                            </div>
                            ${toggleRow('chk-ambient-chatter', 'Ambient Villager Walk-By Chatter', 'Villagers call out greetings when you walk near them', this.ambientChatter)}
                            <div style="display:flex; align-items:center; gap:10px;">
                                <button type="button" id="btn-test-voice" style="padding:8px 14px; border-radius:6px; border:1px solid #ffd783; background:rgba(255,215,131,0.12); color:#ffd783; font-size:12px; font-weight:bold; cursor:pointer;">🔊 Preview Random NPC Voice</button>
                                <span id="voice-preview-label" style="font-size:11.5px; color:#9ebbc2;"></span>
                            </div>
                        </div>
                    </div>

                    <!-- TAB 4: CONTROLS & LANGUAGE -->
                    <div class="settings-tab-pane" data-pane="controls" style="display:none; flex-direction:column; gap:12px;">
                        <div style="background: rgba(4, 12, 20, 0.6); padding: 14px 16px; border-radius: 8px; border: 1px solid rgba(128,222,234,0.18);">
                            <div id="settings-ctrl-header" style="font-size: 13px; font-weight: bold; color: #80deea; letter-spacing: 1px; margin-bottom: 12px; text-transform: uppercase;">
                                🎮 CONTROLS &amp; CAMERA
                            </div>
                            <div style="display: flex; flex-direction: column; gap: 10px;">
                                <div>
                                    <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                                        <span id="label-mouse-sens">Mouse Sensitivity</span>
                                        <strong id="val-mouse-sens" style="color:#ffd783;">${this.mouseSens.toFixed(1)}x</strong>
                                    </div>
                                    <input type="range" id="slider-mouse-sens" min="0.2" max="3.0" step="0.1" value="${this.mouseSens}" style="width:100%; accent-color:#80deea; cursor:pointer;">
                                </div>
                                <label style="display:flex; align-items:center; gap:8px; font-size:12px; cursor:pointer;">
                                    <input type="checkbox" id="chk-invert-y" ${this.invertY ? 'checked' : ''} style="accent-color:#80deea;">
                                    <span id="label-invert-y">Invert Y-Axis</span>
                                </label>
                            </div>
                        </div>

                        <div>
                            <div id="settings-lang-header" style="font-size: 13px; font-weight: bold; color: #80deea; letter-spacing: 1px; margin-bottom: 10px; text-transform: uppercase;">
                                🌐 SELECT LANGUAGE (11 LANGUAGES)
                            </div>
                            <div id="settings-lang-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 7px;">
                                ${langButtonsHtml}
                            </div>
                        </div>
                    </div>

                    <!-- FOOTER ACTIONS -->
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 2px; border-top: 1px solid rgba(128,222,234,0.18); padding-top: 12px;">
                        <span style="font-size:11px; color:#7fa0ab;">Shortcuts: <b>O</b> Settings · <b>U</b> Minimal HUD · <b>H</b> Guide</span>
                        <button type="button" id="settings-save-btn" style="
                            padding: 10px 24px; font-size: 13.5px; font-weight: bold;
                            color: #051017; background: linear-gradient(90deg, #ffd783, #00e5ff);
                            border: none; border-radius: 6px; cursor: pointer; letter-spacing: 1px;
                            box-shadow: 0 4px 16px rgba(0,229,255,0.35);
                        ">SAVE &amp; CLOSE</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
            this.modalEl = modal;

            // Tab switching
            modal.querySelectorAll('.settings-tab-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.switchTab(btn.dataset.tab);
                });
            });

            // HUD toggle bindings
            const bindHudChk = (id, key) => {
                const el = document.getElementById(id);
                if (!el) return;
                el.addEventListener('change', (e) => {
                    this.hudPrefs[key] = e.target.checked;
                    this.saveHudPrefs();
                    this.applyHudPrefs();
                });
            };
            bindHudChk('chk-hud-minimal', 'minimalHud');
            bindHudChk('chk-hud-quest', 'showQuestLog');
            bindHudChk('chk-hud-compass', 'showCompass');
            bindHudChk('chk-hud-minimap', 'showMinimap');
            bindHudChk('chk-hud-clock', 'showClock');
            bindHudChk('chk-hud-controls', 'showControlsHint');
            bindHudChk('chk-hud-crosshair', 'showCrosshair');
            bindHudChk('chk-hud-damage', 'showDamageText');
            bindHudChk('chk-hud-bubbles', 'showSpeechBubbles');
            bindHudChk('chk-hud-shake', 'screenShake');

            const sOpacity = document.getElementById('slider-hud-opacity');
            if (sOpacity) {
                sOpacity.addEventListener('input', (e) => {
                    this.hudPrefs.hudOpacity = parseFloat(e.target.value);
                    document.getElementById('val-hud-opacity').innerText = `${Math.round(this.hudPrefs.hudOpacity * 100)}%`;
                    this.saveHudPrefs();
                    this.applyHudPrefs();
                });
            }

            // Music toggle & movement skip
            const chkMusic = document.getElementById('chk-music-enabled');
            if (chkMusic) {
                chkMusic.addEventListener('change', (e) => {
                    this.musicEnabled = e.target.checked;
                    localStorage.setItem('aethel_music_enabled', String(this.musicEnabled));
                    if (this.bgmHandle) this.bgmHandle.enabled = this.musicEnabled;
                });
            }
            const btnNextMov = document.getElementById('btn-next-movement');
            if (btnNextMov) {
                btnNextMov.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (this.bgmHandle && typeof this.bgmHandle.skipToNextMovement === 'function') {
                        this.bgmHandle.skipToNextMovement();
                        this.refreshNowPlaying();
                    }
                });
            }

            // Voice mode buttons
            modal.querySelectorAll('.voice-mode-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.voiceMode = btn.dataset.vmode;
                    localStorage.setItem('aethel_voice_mode', this.voiceMode);
                    this.applyVoicePrefs();
                    this.updateVoiceModePills();
                });
            });
            this.updateVoiceModePills();

            const sVoice = document.getElementById('slider-voice-vol');
            if (sVoice) {
                sVoice.addEventListener('input', (e) => {
                    this.voiceVol = parseFloat(e.target.value);
                    document.getElementById('val-voice-vol').innerText = `${Math.round(this.voiceVol * 100)}%`;
                    localStorage.setItem('aethel_voice_vol', this.voiceVol);
                    this.applyVoicePrefs();
                });
            }

            const chkChatter = document.getElementById('chk-ambient-chatter');
            if (chkChatter) {
                chkChatter.addEventListener('change', (e) => {
                    this.ambientChatter = e.target.checked;
                    localStorage.setItem('aethel_ambient_chatter', String(this.ambientChatter));
                    this.applyVoicePrefs();
                });
            }

            const btnTestVoice = document.getElementById('btn-test-voice');
            if (btnTestVoice) {
                const samples = [
                    { id: 'blacksmith', name: 'Blacksmith Boris', line: 'Bring me three Aether Shards, and I will temper that steel properly!' },
                    { id: 'merchant', name: 'Merchant Lira', line: 'Welcome back, traveler! Fresh apples and potions just arrived.' },
                    { id: 'hermit', name: 'Hermit of Aethel', line: 'Listen closely... the veil remembers every step you take.' },
                    { id: 'hazel', name: 'Mika the Bunny', line: 'Hehe! Ready for hide-and-seek? Count to ten and come find me!' },
                    { id: 'ignis', name: 'Chief Ignis', line: 'The Caldera burns hotter tonight. Stand ready, Resonator.' },
                    { id: 'archivist_selene', name: 'Archivist Selene', line: 'Beyond the outer wards waits the Echo Crown. Are you prepared?' }
                ];
                let sampleIdx = 0;
                btnTestVoice.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const s = samples[sampleIdx++ % samples.length];
                    const lbl = document.getElementById('voice-preview-label');
                    if (lbl) lbl.innerText = `${s.name}`;
                    if (this.voiceMode === 'rpg_synth' && this.bgmHandle) {
                        for (let i = 0; i < 12; i++) {
                            setTimeout(() => this.bgmHandle.playCharacterVoiceSyllable(s.id, s.line[i * 2] || 'a', i), i * 65);
                        }
                    } else if (this.voiceMode === 'natural' && typeof window.speakLine === 'function') {
                        window.speakLine(s.line, { id: s.id, name: s.name });
                    }
                });
            }

            // Wire up language buttons
            modal.querySelectorAll('.lang-select-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const lang = btn.getAttribute('data-lang');
                    if (lang) this.setLanguage(lang);
                });
            });

            // Wire up audio & camera sliders
            const sMaster = document.getElementById('slider-master-vol');
            const sMusic = document.getElementById('slider-music-vol');
            const sSfx = document.getElementById('slider-sfx-vol');
            const sSens = document.getElementById('slider-mouse-sens');
            const chkInv = document.getElementById('chk-invert-y');

            if (sMaster) {
                sMaster.addEventListener('input', (e) => {
                    this.masterVol = parseFloat(e.target.value);
                    document.getElementById('val-master-vol').innerText = `${Math.round(this.masterVol * 100)}%`;
                    localStorage.setItem('aethel_master_vol', this.masterVol);
                    this.applyAudioAndControls();
                });
            }
            if (sMusic) {
                sMusic.addEventListener('input', (e) => {
                    this.musicVol = parseFloat(e.target.value);
                    document.getElementById('val-music-vol').innerText = `${Math.round(this.musicVol * 100)}%`;
                    localStorage.setItem('aethel_music_vol', this.musicVol);
                    this.applyAudioAndControls();
                });
            }
            if (sSfx) {
                sSfx.addEventListener('input', (e) => {
                    this.sfxVol = parseFloat(e.target.value);
                    document.getElementById('val-sfx-vol').innerText = `${Math.round(this.sfxVol * 100)}%`;
                    localStorage.setItem('aethel_sfx_vol', this.sfxVol);
                    this.applyAudioAndControls();
                });
            }
            if (sSens) {
                sSens.addEventListener('input', (e) => {
                    this.mouseSens = parseFloat(e.target.value);
                    document.getElementById('val-mouse-sens').innerText = `${this.mouseSens.toFixed(1)}x`;
                    localStorage.setItem('aethel_mouse_sens', this.mouseSens);
                    this.applyAudioAndControls();
                });
            }
            if (chkInv) {
                chkInv.addEventListener('change', (e) => {
                    this.invertY = e.target.checked;
                    localStorage.setItem('aethel_invert_y', this.invertY);
                    this.applyAudioAndControls();
                });
            }

            // Close buttons
            const closeX = document.getElementById('settings-close-x');
            const saveBtn = document.getElementById('settings-save-btn');
            if (closeX) closeX.addEventListener('click', () => this.closeModal());
            if (saveBtn) saveBtn.addEventListener('click', () => this.closeModal());

            modal.addEventListener('click', (e) => {
                if (e.target === modal) this.closeModal();
            });
        }

        switchTab(tabName) {
            this.activeTab = tabName;
            if (!this.modalEl) return;
            this.modalEl.querySelectorAll('.settings-tab-btn').forEach(btn => {
                const active = btn.dataset.tab === tabName;
                btn.style.borderColor = active ? '#ffd783' : 'rgba(128,222,234,0.3)';
                btn.style.background = active ? 'rgba(255,215,131,0.16)' : 'rgba(10,25,38,0.6)';
                btn.style.color = active ? '#ffd783' : '#b2ebf2';
            });
            this.modalEl.querySelectorAll('.settings-tab-pane').forEach(pane => {
                pane.style.display = pane.dataset.pane === tabName ? 'flex' : 'none';
            });
            if (tabName === 'audio') this.refreshNowPlaying();
        }

        updateVoiceModePills() {
            if (!this.modalEl) return;
            this.modalEl.querySelectorAll('.voice-mode-btn').forEach(btn => {
                const active = btn.dataset.vmode === this.voiceMode;
                btn.style.borderColor = active ? '#ffd783' : 'rgba(128,222,234,0.35)';
                btn.style.background = active ? 'rgba(0,229,255,0.2)' : 'rgba(10,25,38,0.7)';
            });
        }

        refreshNowPlaying() {
            const el = document.getElementById('music-now-playing');
            if (!el || !this.bgmHandle || typeof this.bgmHandle.getNowPlayingInfo !== 'function') return;
            const info = this.bgmHandle.getNowPlayingInfo();
            el.innerText = `${info.movementName}  ·  Bar ${info.bar} / ${info.totalBars}  (${info.theme})`;
        }

        bindGlobalEvents() {
            const openSettingsBtn = document.getElementById('open-settings-btn');
            if (openSettingsBtn) {
                openSettingsBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.openModal();
                });
            }

            const hudSettingsBtn = document.getElementById('hud-settings-btn');
            if (hudSettingsBtn) {
                hudSettingsBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.openModal();
                });
            }

            // Keyboard shortcuts: 'O' Settings, 'U' Minimal HUD, 'Escape' close Settings
            window.addEventListener('keydown', (e) => {
                if (e.code === 'Escape' && window.settingsModalActive) {
                    e.preventDefault();
                    this.closeModal();
                    return;
                }
                const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
                if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

                if (e.code === 'KeyO' && !e.repeat) {
                    if (window.settingsModalActive) {
                        this.closeModal();
                    } else if (!window.reviveModalActive && !window.dlgActive) {
                        this.openModal();
                    }
                } else if (e.code === 'KeyU' && !e.repeat && window.gameStarted && !window.settingsModalActive && !window.dlgActive) {
                    this.hudPrefs.minimalHud = !this.hudPrefs.minimalHud;
                    const chk = document.getElementById('chk-hud-minimal');
                    if (chk) chk.checked = this.hudPrefs.minimalHud;
                    this.saveHudPrefs();
                    this.applyHudPrefs();
                    if (window.showMessage) {
                        window.showMessage(this.hudPrefs.minimalHud ? 'Minimal HUD enabled (Press U to restore)' : 'Full HUD restored', 2200);
                    }
                }
            });

            window.openGameSettings = () => this.openModal();
            window.closeGameSettings = () => this.closeModal();
        }

        openModal() {
            if (!this.modalEl) this.initDOM();
            if (window.controls && window.controls.isLocked) {
                try { window.controls.unlock(); } catch (e) {}
            }
            try { document.exitPointerLock(); } catch (e) {}

            window.settingsModalActive = true;
            this.modalEl.style.display = 'flex';
            this.updateActiveLanguagePill();
            this.updateVoiceModePills();
            this.refreshNowPlaying();
            if (this.nowPlayingTimer) clearInterval(this.nowPlayingTimer);
            this.nowPlayingTimer = setInterval(() => this.refreshNowPlaying(), 600);
        }

        closeModal() {
            if (this.nowPlayingTimer) { clearInterval(this.nowPlayingTimer); this.nowPlayingTimer = null; }
            if (this.modalEl) this.modalEl.style.display = 'none';
            window.settingsModalActive = false;

            if (window.gameStarted && !window.dlgActive && !window.reviveModalActive) {
                const startScreen = document.getElementById('start-screen');
                const isStartScreenVisible = startScreen && !startScreen.classList.contains('hidden');
                if (!isStartScreenVisible) {
                    if (!window.touchMode && window.controls && typeof window.controls.lock === 'function') {
                        setTimeout(() => { try { window.controls.lock(); } catch (e) {} }, 100);
                    }
                }
            }
        }

        setLanguage(langCode) {
            if (!I18N_DICTIONARIES[langCode]) return;
            this.currentLang = langCode;
            localStorage.setItem('aethel_language', langCode);
            this.applyLanguage(langCode);
            this.updateActiveLanguagePill();
            if (window.audio && typeof window.audio.chime === 'function') {
                try { window.audio.chime(); } catch(e) {}
            }
        }

        updateActiveLanguagePill() {
            if (!this.modalEl) return;
            this.modalEl.querySelectorAll('.lang-select-btn').forEach(btn => {
                const code = btn.getAttribute('data-lang');
                if (code === this.currentLang) {
                    btn.style.borderColor = '#ffd783';
                    btn.style.background = 'rgba(0, 229, 255, 0.22)';
                    btn.style.boxShadow = '0 0 14px rgba(255, 215, 131, 0.5)';
                } else {
                    btn.style.borderColor = 'rgba(128,222,234,0.28)';
                    btn.style.background = 'rgba(10,25,38,0.7)';
                    btn.style.boxShadow = 'none';
                }
            });
        }

        applyLanguage(langCode) {
            const dict = I18N_DICTIONARIES[langCode] || I18N_DICTIONARIES.en;
            const config = I18N_CONFIG[langCode] || I18N_CONFIG.en;

            const isRtl = config.dir === 'rtl';
            document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
            if (this.modalEl) {
                const card = this.modalEl.querySelector('#settings-card');
                if (card) {
                    card.style.direction = isRtl ? 'rtl' : 'ltr';
                    card.style.textAlign = isRtl ? 'right' : 'left';
                }
            }

            const startH1 = document.querySelector('#start-screen h1');
            const startDesc = document.getElementById('start-description');
            const startBtn = document.getElementById('start-btn');
            const isPaused = startBtn && startBtn.style.display !== 'none' && window.gameStarted;

            if (startH1) startH1.innerText = isPaused ? dict.paused_title : dict.game_title;
            if (startDesc) startDesc.innerText = isPaused ? dict.paused_desc : dict.game_subtitle;

            const godBtn = document.getElementById('god-mode-btn');
            if (godBtn) godBtn.innerHTML = `${dict.god_mode}<span>${dict.god_mode_desc}</span>`;
            const questBtn = document.getElementById('quest-mode-btn');
            if (questBtn) questBtn.innerHTML = `${dict.quest_mode}<span>${dict.quest_mode_desc}</span>`;
            const trainBtn = document.getElementById('training-mode-btn');
            if (trainBtn) trainBtn.innerHTML = `${dict.training_mode}<span>${dict.training_mode_desc}</span>`;
            const battleBtn = document.getElementById('battle-mode-btn');
            if (battleBtn) battleBtn.innerHTML = `${dict.battle_mode}<span>${dict.battle_mode_desc}</span>`;

            if (startBtn) startBtn.innerText = dict.resume;
            const resetBtn = document.getElementById('reset-save-btn');
            if (resetBtn) resetBtn.innerText = dict.reset_save;
            const openSettingsBtn = document.getElementById('open-settings-btn');
            if (openSettingsBtn) openSettingsBtn.innerText = dict.settings_btn;
            const hudSettingsText = document.getElementById('hud-settings-text');
            if (hudSettingsText) hudSettingsText.innerText = dict.tab_settings;

            const reviveModal = document.getElementById('revive-modal');
            if (reviveModal) {
                const h2 = reviveModal.querySelector('h2');
                if (h2) h2.innerText = dict.revive_title;
                const p = reviveModal.querySelector('p');
                if (p) p.innerText = dict.revive_desc;
                const spotBtn = document.getElementById('revive-spot-btn');
                if (spotBtn) spotBtn.innerText = dict.revive_spot_btn;
                const respawnBtn = document.getElementById('respawn-town-btn');
                if (respawnBtn) respawnBtn.innerText = dict.respawn_town_btn;
                reviveModal.style.direction = isRtl ? 'rtl' : 'ltr';
            }

            const titleEl = document.getElementById('settings-modal-title');
            if (titleEl) titleEl.innerHTML = `⚙️ ${dict.settings_title}`;
            const langHdr = document.getElementById('settings-lang-header');
            if (langHdr) langHdr.innerText = `🌐 ${dict.label_language}`;
            const ctrlHdr = document.getElementById('settings-ctrl-header');
            if (ctrlHdr) ctrlHdr.innerText = `🎮 ${dict.tab_controls}`;

            const lMaster = document.getElementById('label-master-vol');
            if (lMaster) lMaster.innerText = dict.label_master_vol;
            const lMusic = document.getElementById('label-music-vol');
            if (lMusic) lMusic.innerText = dict.label_music_vol;
            const lSfx = document.getElementById('label-sfx-vol');
            if (lSfx) lSfx.innerText = dict.label_sfx_vol;
            const lSens = document.getElementById('label-mouse-sens');
            if (lSens) lSens.innerText = dict.label_mouse_sens;
            const lInv = document.getElementById('label-invert-y');
            if (lInv) lInv.innerText = dict.label_invert_y;
            const saveBtn = document.getElementById('settings-save-btn');
            if (saveBtn) saveBtn.innerText = dict.label_close;

            const kbHint = document.getElementById('dlg-hint-keyboard');
            if (kbHint) kbHint.innerText = dict.dialogue_hint_kb;
            const touchHint = document.getElementById('dlg-hint-touch');
            if (touchHint) touchHint.innerText = dict.dialogue_hint_touch;
        }

        applyAudioAndControls() {
            if (this.audioHandle && this.audioHandle.master && this.audioHandle.master.gain) {
                this.audioHandle.master.gain.value = 0.60 * this.masterVol;
            }
            if (this.bgmHandle) {
                this.bgmHandle.enabled = this.musicEnabled;
                if (this.bgmHandle.musicGain && this.bgmHandle.musicGain.gain) {
                    this.bgmHandle.musicGain.gain.value = 0.34 * this.musicVol;
                }
                if (this.bgmHandle.sfxGain && this.bgmHandle.sfxGain.gain) {
                    this.bgmHandle.sfxGain.gain.value = 0.44 * this.sfxVol;
                }
                if (this.bgmHandle.voiceGain && this.bgmHandle.voiceGain.gain) {
                    this.bgmHandle.voiceGain.gain.value = 0.65 * this.voiceVol;
                }
            }
            if (this.controlsHandle) {
                this.controlsHandle.pointerSpeed = this.mouseSens;
            }
            window.mouseInvertY = this.invertY;
        }
    }


    // --------------------------------------------------------------------------
    // 9. GLOBAL HOOKS & LAUNCHER
    // --------------------------------------------------------------------------
    let questCompass = null;

    whenGameReady(() => {
        // Initialize managers
        reviveEngine = new ReviveManager();
        bgmEngine = new SymphonicMusicEngine();
        bgmEngine.init(window.audio);

        mobileControlsEngine = new AdvancedMobileControls();
        dialogueEnhancer = new DialogueEnhancer();
        combatTextEngine = new FloatingCombatTextManager();
        cloudEngine = new Gorgeous3DCloudSystem();
        questCompass = new QuestCompassHUD();

        if (!localizationManager) {
            localizationManager = new LocalizationAndSettingsManager();
        }
        localizationManager.bindEngineHandles(window.audio, bgmEngine, window.controls);
        window.localizationManager = localizationManager;

        // Hook death event to ad-free Revive modal
        window.onPlayerDeath = () => {
            if (reviveEngine) {
                return reviveEngine.promptRevive();
            }
            return false;
        };

        // Hook hit shake to damage
        const origTakeDmg = window.takePlayerDamage;
        if (origTakeDmg) {
            window.takePlayerDamage = (baseDamage) => {
                origTakeDmg(baseDamage);
                triggerScreenShake(0.18);
                if (navigator.vibrate) navigator.vibrate([40, 20, 40]);
            };
        }

        // Hook quest completion celebratory floating text
        window.onQuestVictory = () => {
            if (combatTextEngine && window.player) {
                combatTextEngine.spawnText('⭐ QUEST COMPLETED! ⭐', window.player.x, window.player.y + 1, window.player.z, '#ffd783', true);
            }
        };

        // Secondary update loop for combat text, 3D clouds, quest compass, and screen shake
        let lastTime = performance.now();
        function patchTick() {
            requestAnimationFrame(patchTick);
            const now = performance.now();
            const dt = Math.min(0.1, (now - lastTime) / 1000);
            lastTime = now;

            if (combatTextEngine) combatTextEngine.update(dt);
            if (cloudEngine) cloudEngine.update(dt);
            if (questCompass) questCompass.update();
            updateScreenFX(dt);
        }
        patchTick();

        console.log('Echoes of Aethel Enhancements Active: Dynamic Music Synth, 3D Clouds, Mobile Controls, Localization & FX Loaded.');
    });

    // Immediate startup for localization manager so menus are localized immediately
    let localizationManager = null;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            if (!localizationManager) localizationManager = new LocalizationAndSettingsManager();
            window.localizationManager = localizationManager;
        });
    } else {
        localizationManager = new LocalizationAndSettingsManager();
        window.localizationManager = localizationManager;
    }

})();
