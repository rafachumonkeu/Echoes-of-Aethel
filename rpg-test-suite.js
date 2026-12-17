'use strict';

// Automated unit & integration tests for Echoes of Aethel v8 systems.
// Can run in Node.js (with mocked browser globals) or in a browser console.

function createMockEnv() {
    const store = new Map();
    const g = typeof globalThis !== 'undefined' ? globalThis : window;
    if (!g.localStorage) {
        g.localStorage = {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => store.set(k, String(v)),
            removeItem: (k) => store.delete(k)
        };
    }
    if (!g.document) {
        const makeEl = (id = '') => ({
            id,
            style: {},
            innerHTML: '',
            textContent: '',
            value: '',
            disabled: false,
            children: [],
            addEventListener() {},
            setAttribute() {},
            closest() { return null; },
            querySelectorAll() { return []; },
            querySelector() { return makeEl(); },
            appendChild(c) { this.children.push(c); }
        });
        const registry = new Map();
        g.document = {
            body: makeEl('body'),
            activeElement: null,
            createElement: (tag) => makeEl(tag),
            getElementById: (id) => {
                if (!registry.has(id)) registry.set(id, makeEl(id));
                return registry.get(id);
            },
            addEventListener() {}
        };
    }
    if (!g.window) g.window = g;
    g.window.gameStarted = true;
    g.window.player = { x: 10, y: 1.7, z: 10, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, inventory: { shards: 2, plants: 3, ironOre: 2, apples: 2, bread: 0, torches: 0, potions: 0 } };
    g.window.camera = {
        position: { x: 10, y: 1.7, z: 10 },
        quaternion: {},
        getWorldDirection(v) { v.set(0, 0, -1); return v; }
    };
    g.window.THREE = {
        Vector3: class {
            constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
            set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
            lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
            normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
        },
        Euler: class {
            constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
            setFromQuaternion() { return this; }
        },
        BufferGeometry: class { setAttribute() {} },
        Float32BufferAttribute: class {},
        PointsMaterial: class { constructor() { this.color = { setHex() {} }; } },
        Points: class { constructor() { this.visible = false; this.position = { set() {} }; this.geometry = { attributes: { position: { needsUpdate: false } } }; } }
    };
    return g;
}

function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
}

function runTests() {
    const g = createMockEnv();
    require('../src/rpg-systems.js');
    const rpg = g.window.rpgSystems;
    assert(!!rpg, 'rpgSystems should be registered on window');

    // 1. XP & Level Up
    const startLv = rpg.state.level;
    rpg.grantXP(120, 'Test Victory');
    assert(rpg.state.level > startLv, 'Level should increase after 120 XP');
    assert(rpg.state.skillPoints >= 1, 'Level up should award at least 1 skill point');

    // 2. Class Selection
    rpg.setClass('bladeweaver');
    assert(rpg.state.classId === 'bladeweaver', 'Class should switch to bladeweaver');

    // 3. Skill Unlock
    rpg.unlockSkill('keen_parry');
    assert(rpg.state.skills.keen_parry === 1, 'keen_parry should be rank 1');

    // 4. Field Crafting
    rpg.craftRecipe('field_potion');
    assert(g.window.player.inventory.potions === 1, 'Crafting field_potion should add 1 potion');
    assert(g.window.player.inventory.shards === 1, 'Crafting field_potion should consume 1 shard');

    // 5. Guard & Parry Damage Reduction
    rpg.setBlocking(true);
    const parried = rpg.modifyIncomingDamage(30);
    assert(parried === 0, 'Immediate guard activation should parry attack for 0 damage');

    console.log('ALL RPG TEST SUITE CHECKS PASSED (5/5)');
}

runTests();
