/* ==============================================================================
   ECHOES OF AETHEL — LAN QUEST GAME TOGETHER
   - Same-PC localhost discovery via BroadcastChannel + LAN server relay (/lan/*)
   - Cross-device LAN P2P via WebRTC DataChannels (Invite / Join Codes)
   - Co-op Quest Game Together: shared quest progression, 3D player avatars, and chat
   ============================================================================== */

(function () {
    'use strict';

    const BC_CHANNEL_NAME = 'aethel-lan-quest-v1';

    function randomId(len = 6) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let out = '';
        for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
        return out;
    }

    function encodeSignal(prefix, obj) {
        const json = JSON.stringify(obj);
        const bytes = new TextEncoder().encode(json);
        let bin = '';
        bytes.forEach(b => { bin += String.fromCharCode(b); });
        return prefix + btoa(bin);
    }

    function decodeSignal(str, expectedPrefix) {
        const clean = (str || '').trim();
        if (!clean.startsWith(expectedPrefix)) throw new Error('Invalid code format.');
        const b64 = clean.slice(expectedPrefix.length);
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return JSON.parse(new TextDecoder().decode(bytes));
    }

    function whenGameReady(callback) {
        if (window.THREE && window.camera && window.player && window.scene) {
            callback();
        } else {
            const t = setInterval(() => {
                if (window.THREE && window.camera && window.player && window.scene) {
                    clearInterval(t);
                    callback();
                }
            }, 60);
        }
    }

    class LanQuestLobby {
        constructor() {
            this.peerId = 'P-' + randomId(6);
            this.playerName = localStorage.getItem('aethel_lan_name') || ('Resonator-' + randomId(3));
            this.playerColor = localStorage.getItem('aethel_lan_color') || '#42a5f5';
            this.role = null; // 'host' | 'guest'
            this.roomId = null;
            this.inMatch = false;

            this.peers = new Map();
            this.pendingOfferPC = null;
            this.pendingGuestPC = null;
            this.discoveredRooms = new Map();

            this.bc = (typeof BroadcastChannel !== 'undefined') ? new BroadcastChannel(BC_CHANNEL_NAME) : null;
            if (this.bc) {
                this.bc.onmessage = (ev) => this.handleBroadcastMessage(ev.data);
            }

            this.beaconTimer = null;
            this.syncTimer = null;
            this.serverPollTimer = null;
            this.outboundQueue = [];
            this.httpRelayAvailable = window.location.protocol.startsWith('http');
            this.chatOpen = false;
            this.overlayEl = null;
            this.hudEl = null;
            this.chatEl = null;

            this.initUI();
            this.bindMenuButtons();
            this.startDiscoveryLoop();
        }

        initUI() {
            if (document.getElementById('lan-lobby-overlay')) return;

            const overlay = document.createElement('div');
            overlay.id = 'lan-lobby-overlay';
            overlay.style.cssText = `
                position: fixed; inset: 0; z-index: 950000; display: none;
                align-items: center; justify-content: center; padding: 16px;
                background: rgba(3, 8, 16, 0.90); backdrop-filter: blur(12px);
                color: #e0f7fa; font-family: 'Segoe UI', Tahoma, sans-serif;
                box-sizing: border-box; pointer-events: auto;
            `;

            overlay.innerHTML = `
                <div style="
                    width: min(720px, 96vw); max-height: 90vh; overflow-y: auto;
                    background: linear-gradient(150deg, rgba(8,22,36,0.98), rgba(14,12,28,0.98));
                    border: 1.5px solid rgba(255,215,131,0.65); border-radius: 14px; padding: 22px;
                    box-shadow: 0 20px 60px rgba(0,0,0,0.85), 0 0 36px rgba(0,229,255,0.18);
                    box-sizing: border-box; display: flex; flex-direction: column; gap: 14px;
                ">
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(128,222,234,0.22); padding-bottom:10px;">
                        <div>
                            <h2 style="margin:0; color:#ffd783; font-size:21px; letter-spacing:2px;">🌐 LAN QUEST GAME TOGETHER</h2>
                            <div style="font-size:11.5px; color:#9ebbc2; margin-top:3px;">Co-op Quest Adventure · See each other's 3D avatars &amp; sync quests</div>
                        </div>
                        <button type="button" id="lan-close-btn" style="background:transparent; border:none; color:#80deea; font-size:22px; cursor:pointer;">✕</button>
                    </div>

                    <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; background:rgba(4,12,20,0.65); padding:10px 12px; border-radius:8px; border:1px solid rgba(128,222,234,0.2);">
                        <label style="display:flex; align-items:center; gap:8px; font-size:12.5px; flex:1; min-width:200px;">
                            <span>Your Name</span>
                            <input id="lan-player-name" type="text" maxlength="18" value="${this.playerName}" style="flex:1; padding:7px 10px; background:#08121b; color:#e0f7fa; border:1px solid rgba(128,222,234,0.45); border-radius:5px; font:inherit;">
                        </label>
                        <label style="display:flex; align-items:center; gap:8px; font-size:12.5px;">
                            <span>Avatar Color</span>
                            <input id="lan-player-color" type="color" value="${this.playerColor}" style="width:38px; height:32px; background:#08121b; border:1px solid rgba(128,222,234,0.45); border-radius:5px; cursor:pointer;">
                        </label>
                        <div style="font-size:11px; color:#80cbc4; padding:4px 8px; border-radius:6px; background:rgba(128,222,234,0.08);">
                            URL: <strong id="lan-host-url">${window.location.origin}</strong>
                        </div>
                    </div>

                    <div style="display:flex; gap:8px;">
                        <button type="button" class="lan-tab-btn" data-lan-tab="host" style="flex:1; padding:10px; border-radius:8px; border:1px solid #ffd783; background:rgba(255,215,131,0.16); color:#ffd783; font-weight:bold; font-size:13px; cursor:pointer;">⚔️ Host Quest Lobby</button>
                        <button type="button" class="lan-tab-btn" data-lan-tab="join" style="flex:1; padding:10px; border-radius:8px; border:1px solid rgba(128,222,234,0.35); background:rgba(10,25,38,0.65); color:#b2ebf2; font-weight:bold; font-size:13px; cursor:pointer;">🔗 Join Quest Lobby</button>
                    </div>

                    <div id="lan-pane-host" style="display:flex; flex-direction:column; gap:12px;">
                        <div style="font-size:12px; color:#b2ebf2; background:rgba(128,222,234,0.06); padding:10px 12px; border-radius:6px;">
                            Explore Aethel together in Quest Game mode with synced quest progress, live 3D avatars, and chat (<b>T</b>).
                        </div>

                        <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
                            <button type="button" id="lan-create-room-btn" class="inventory-btn" style="border-color:#ffd783; color:#ffd783; font-weight:bold;">🚀 Create Quest Lobby</button>
                            <span id="lan-host-status" style="font-size:12px; color:#80cbc4;">Ready to host a Quest lobby.</span>
                        </div>

                        <div id="lan-host-webrtc-box" style="display:none; flex-direction:column; gap:10px; background:rgba(8,26,38,0.7); padding:12px; border-radius:8px; border:1px solid rgba(128,222,234,0.3);">
                            <div style="font-size:12px; color:#ffd783; font-weight:bold;">
                                📡 Share Invite Code (or open another tab on localhost / same LAN server to auto-join):
                            </div>
                            <div style="display:flex; gap:8px;">
                                <input id="lan-offer-out" type="text" readonly placeholder="Generating invite code..." style="flex:1; padding:8px; background:#050d14; color:#80deea; border:1px solid rgba(128,222,234,0.4); border-radius:5px; font-family:monospace; font-size:11px;">
                                <button type="button" id="lan-copy-offer-btn" class="inventory-btn">📋 Copy</button>
                                <button type="button" id="lan-new-offer-btn" class="inventory-btn">+ Invite</button>
                            </div>
                            <div style="font-size:12px; color:#ffd783; font-weight:bold;">
                                📡 Paste Friend's Join Code &amp; Connect:
                            </div>
                            <div style="display:flex; gap:8px;">
                                <input id="lan-answer-in" type="text" placeholder="Paste AETHEL-ANS-... code" style="flex:1; padding:8px; background:#050d14; color:#e0f7fa; border:1px solid rgba(128,222,234,0.4); border-radius:5px; font-family:monospace; font-size:11px;">
                                <button type="button" id="lan-accept-answer-btn" class="inventory-btn" style="border-color:#69f0ae; color:#69f0ae;">✅ Connect</button>
                            </div>
                        </div>
                    </div>

                    <div id="lan-pane-join" style="display:none; flex-direction:column; gap:12px;">
                        <div style="background:rgba(4,12,20,0.6); padding:12px; border-radius:8px; border:1px solid rgba(128,222,234,0.22);">
                            <div style="font-size:12px; font-weight:bold; color:#69f0ae; margin-bottom:8px;">⚡ Localhost &amp; Same-Server Lobbies</div>
                            <div id="lan-discovered-list" style="display:flex; flex-direction:column; gap:6px; font-size:12px; color:#9ebbc2;">
                                Scanning for open Quest lobbies...
                            </div>
                        </div>

                        <div style="background:rgba(8,26,38,0.7); padding:12px; border-radius:8px; border:1px solid rgba(128,222,234,0.3); display:flex; flex-direction:column; gap:10px;">
                            <div style="font-size:12px; color:#ffd783; font-weight:bold;">📡 Join via Invite Code:</div>
                            <div style="display:flex; gap:8px;">
                                <input id="lan-offer-in" type="text" placeholder="Paste AETHEL-OFFER-... code" style="flex:1; padding:8px; background:#050d14; color:#e0f7fa; border:1px solid rgba(128,222,234,0.4); border-radius:5px; font-family:monospace; font-size:11px;">
                                <button type="button" id="lan-gen-answer-btn" class="inventory-btn" style="border-color:#ffd783; color:#ffd783;">Create Join Code</button>
                            </div>
                            <div id="lan-answer-out-wrap" style="display:none; flex-direction:column; gap:6px;">
                                <div style="font-size:12px; color:#69f0ae; font-weight:bold;">Send Join Code back to Host:</div>
                                <div style="display:flex; gap:8px;">
                                    <input id="lan-answer-out" type="text" readonly style="flex:1; padding:8px; background:#050d14; color:#69f0ae; border:1px solid rgba(105,240,174,0.45); border-radius:5px; font-family:monospace; font-size:11px;">
                                    <button type="button" id="lan-copy-answer-btn" class="inventory-btn">📋 Copy</button>
                                </div>
                            </div>
                            <div id="lan-guest-status" style="font-size:12px; color:#80cbc4;">Waiting to join a Quest lobby.</div>
                        </div>
                    </div>

                    <div style="background:rgba(4,12,20,0.72); padding:12px; border-radius:8px; border:1px solid rgba(128,222,234,0.22);">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <span style="font-size:12px; font-weight:bold; color:#80deea; letter-spacing:1px;">QUEST PARTY</span>
                            <span id="lan-room-badge" style="font-size:11px; color:#ffd783;">Not in a lobby</span>
                        </div>
                        <div id="lan-roster-list" style="display:flex; flex-wrap:wrap; gap:8px; font-size:12.5px; color:#c4dce3;">
                            <span>No players connected yet.</span>
                        </div>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-top:1px solid rgba(128,222,234,0.18); padding-top:10px;">
                        <button type="button" id="lan-leave-btn" class="inventory-btn" style="border-color:#ff8a80; color:#ff8a80; display:none;">Leave Lobby</button>
                        <div style="display:flex; gap:10px; margin-left:auto;">
                            <button type="button" id="lan-back-btn" class="inventory-btn">Back</button>
                            <button type="button" id="lan-start-match-btn" style="
                                display:none; padding:11px 24px; font-size:14px; font-weight:bold;
                                color:#051017; background:linear-gradient(90deg, #ffd783, #00e5ff);
                                border:none; border-radius:6px; cursor:pointer; letter-spacing:1px;
                                box-shadow:0 4px 18px rgba(0,229,255,0.38);
                            ">⚔️ START QUEST TOGETHER</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
            this.overlayEl = overlay;

            const hud = document.createElement('div');
            hud.id = 'lan-match-hud';
            hud.style.cssText = `
                position: fixed; top: 64px; right: 18px; z-index: 16; display: none;
                min-width: 210px; max-width: 280px; padding: 10px 12px;
                background: rgba(5, 14, 24, 0.78); border: 1px solid rgba(255, 215, 131, 0.45);
                border-radius: 10px; color: #e0f7fa; font-family: 'Segoe UI', Tahoma, sans-serif;
                font-size: 12px; backdrop-filter: blur(6px); pointer-events: none;
                box-shadow: 0 6px 22px rgba(0,0,0,0.45);
            `;
            hud.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,215,131,0.25); padding-bottom:5px; margin-bottom:6px;">
                    <strong style="color:#ffd783; letter-spacing:1px; font-size:11px;">🌐 QUEST TOGETHER</strong>
                    <span id="lan-hud-mode" style="font-size:10px; color:#80deea;">Co-op</span>
                </div>
                <div id="lan-hud-players" style="display:flex; flex-direction:column; gap:5px;"></div>
                <div style="margin-top:7px; padding-top:5px; border-top:1px solid rgba(128,222,234,0.18); font-size:10px; color:#9ebbc2;">
                    Press <b>T</b> to chat
                </div>
            `;
            document.body.appendChild(hud);
            this.hudEl = hud;

            const chat = document.createElement('div');
            chat.id = 'lan-chat-box';
            chat.style.cssText = `
                position: fixed; left: 22px; bottom: 96px; z-index: 18; display: none;
                width: min(340px, 84vw); pointer-events: none;
                font-family: 'Segoe UI', Tahoma, sans-serif; font-size: 12.5px;
            `;
            chat.innerHTML = `
                <div id="lan-chat-log" style="display:flex; flex-direction:column; gap:4px; margin-bottom:6px; max-height:140px; overflow:hidden;"></div>
                <input id="lan-chat-input" type="text" maxlength="120" placeholder="Type message and press Enter..." style="
                    display:none; width:100%; box-sizing:border-box; padding:8px 10px;
                    background:rgba(4,12,22,0.92); color:#e0f7fa; border:1px solid #80deea;
                    border-radius:6px; font:inherit; pointer-events:auto;
                ">
            `;
            document.body.appendChild(chat);
            this.chatEl = chat;

            this.bindLobbyEvents();
        }

        bindMenuButtons() {
            const btn = document.getElementById('lan-lobby-btn');
            if (btn) {
                btn.innerHTML = '🌐 LAN Quest Together<span>Play Quest Game together with synced quests and 3D avatars.</span>';
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.openLobby();
                });
            }
            document.getElementById('battle-lan-btn')?.remove();
        }

        bindLobbyEvents() {
            const close = () => this.closeLobby();
            document.getElementById('lan-close-btn').addEventListener('click', close);
            document.getElementById('lan-back-btn').addEventListener('click', close);

            document.getElementById('lan-player-name').addEventListener('input', (e) => {
                this.playerName = e.target.value.trim() || ('Resonator-' + randomId(3));
                localStorage.setItem('aethel_lan_name', this.playerName);
                this.renderRoster();
            });
            document.getElementById('lan-player-color').addEventListener('input', (e) => {
                this.playerColor = e.target.value;
                localStorage.setItem('aethel_lan_color', this.playerColor);
                this.renderRoster();
            });

            this.overlayEl.querySelectorAll('.lan-tab-btn').forEach(btn => {
                btn.addEventListener('click', () => this.switchTab(btn.dataset.lanTab));
            });

            document.getElementById('lan-create-room-btn').addEventListener('click', () => this.createHostLobby());
            document.getElementById('lan-new-offer-btn').addEventListener('click', () => this.generateHostWebRTCOffer());
            document.getElementById('lan-copy-offer-btn').addEventListener('click', () => this.copyInput('lan-offer-out', 'lan-copy-offer-btn'));
            document.getElementById('lan-accept-answer-btn').addEventListener('click', () => this.acceptGuestAnswer());

            document.getElementById('lan-gen-answer-btn').addEventListener('click', () => this.generateGuestWebRTCAnswer());
            document.getElementById('lan-copy-answer-btn').addEventListener('click', () => this.copyInput('lan-answer-out', 'lan-copy-answer-btn'));

            document.getElementById('lan-leave-btn').addEventListener('click', () => this.leaveLobby());
            document.getElementById('lan-start-match-btn').addEventListener('click', () => this.hostStartMatch());

            window.addEventListener('keydown', (e) => {
                if (!this.inMatch) return;
                const input = document.getElementById('lan-chat-input');
                if (this.chatOpen) {
                    if (e.code === 'Escape') {
                        e.preventDefault();
                        this.closeChat();
                    } else if (e.code === 'Enter') {
                        e.preventDefault();
                        const text = input.value.trim();
                        if (text) this.sendChat(text);
                        input.value = '';
                        this.closeChat();
                    }
                    return;
                }
                const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
                if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
                if (e.code === 'KeyT' && !e.repeat && !window.dlgActive && !window.settingsModalActive && !window.inventoryOpen) {
                    e.preventDefault();
                    this.openChat();
                }
            });
        }

        switchTab(tab) {
            this.overlayEl.querySelectorAll('.lan-tab-btn').forEach(btn => {
                const active = btn.dataset.lanTab === tab;
                btn.style.borderColor = active ? '#ffd783' : 'rgba(128,222,234,0.35)';
                btn.style.background = active ? 'rgba(255,215,131,0.16)' : 'rgba(10,25,38,0.65)';
                btn.style.color = active ? '#ffd783' : '#b2ebf2';
            });
            document.getElementById('lan-pane-host').style.display = tab === 'host' ? 'flex' : 'none';
            document.getElementById('lan-pane-join').style.display = tab === 'join' ? 'flex' : 'none';
            if (tab === 'join') this.renderDiscoveredRooms();
        }

        openLobby() {
            window.lanLobbyOpen = true;
            if (window.controls && window.controls.isLocked) {
                try { window.controls.unlock(); } catch (e) {}
            }
            this.overlayEl.style.display = 'flex';
            this.renderRoster();
            this.renderDiscoveredRooms();
        }

        closeLobby() {
            window.lanLobbyOpen = false;
            this.overlayEl.style.display = 'none';
        }

        copyInput(inputId, btnId) {
            const el = document.getElementById(inputId);
            const btn = document.getElementById(btnId);
            if (!el || !el.value) return;
            navigator.clipboard?.writeText(el.value).catch(() => {
                el.select();
                document.execCommand('copy');
            });
            if (btn) {
                const orig = btn.innerText;
                btn.innerText = '✅ Copied!';
                setTimeout(() => { btn.innerText = orig; }, 1400);
            }
        }

        async createHostLobby() {
            this.leaveLobby(true);
            this.role = 'host';
            this.roomId = 'QUEST-' + randomId(4);

            document.getElementById('lan-host-webrtc-box').style.display = 'flex';
            document.getElementById('lan-leave-btn').style.display = 'inline-block';
            document.getElementById('lan-start-match-btn').style.display = 'inline-block';
            document.getElementById('lan-room-badge').innerText = `Room ${this.roomId} · HOST`;
            document.getElementById('lan-host-status').innerText = `Quest Lobby ${this.roomId} is live!`;

            if (this.beaconTimer) clearInterval(this.beaconTimer);
            this.beaconTimer = setInterval(() => {
                if (!this.bc || this.role !== 'host' || this.inMatch) return;
                this.bc.postMessage({
                    kind: 'room_beacon',
                    roomId: this.roomId,
                    hostId: this.peerId,
                    hostName: this.playerName,
                    playerCount: this.peers.size + 1
                });
            }, 1200);

            this.renderRoster();
            await this.generateHostWebRTCOffer();
        }

        async waitForIceGathering(pc, timeoutMs = 2000) {
            if (pc.iceGatheringState === 'complete') return;
            await new Promise((resolve) => {
                const timer = setTimeout(resolve, timeoutMs);
                pc.addEventListener('icegatheringstatechange', () => {
                    if (pc.iceGatheringState === 'complete') {
                        clearTimeout(timer);
                        resolve();
                    }
                });
            });
        }

        async generateHostWebRTCOffer() {
            const outEl = document.getElementById('lan-offer-out');
            const statusEl = document.getElementById('lan-host-status');
            outEl.value = 'Gathering LAN candidates...';
            try {
                const pc = new RTCPeerConnection({ iceServers: [] });
                const dc = pc.createDataChannel('aethel-quest', { ordered: false, maxRetransmits: 0 });
                this.pendingOfferPC = { pc, dc };

                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                await this.waitForIceGathering(pc, 2000);

                outEl.value = encodeSignal('AETHEL-OFFER-', {
                    r: this.roomId,
                    h: this.peerId,
                    n: this.playerName,
                    c: this.playerColor,
                    sdp: pc.localDescription.sdp
                });
                statusEl.innerText = `Invite code ready for ${this.roomId}.`;
            } catch (err) {
                outEl.value = '';
                statusEl.innerText = 'Same-browser tabs and LAN server sync work automatically.';
            }
        }

        async acceptGuestAnswer() {
            const inEl = document.getElementById('lan-answer-in');
            const statusEl = document.getElementById('lan-host-status');
            if (!this.pendingOfferPC) {
                statusEl.innerText = 'Click "+ Invite" first to generate an invite code.';
                return;
            }
            try {
                const data = decodeSignal(inEl.value, 'AETHEL-ANS-');
                const { pc, dc } = this.pendingOfferPC;
                this.pendingOfferPC = null;

                await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
                const peerObj = this.registerPeer(data.p, data.n, data.c, 'webrtc', pc, dc);
                this.wireDataChannel(peerObj, dc);

                inEl.value = '';
                statusEl.innerText = `Connecting to ${data.n}...`;
            } catch (err) {
                statusEl.innerText = 'Invalid Join Code.';
            }
        }

        async generateGuestWebRTCAnswer() {
            const inEl = document.getElementById('lan-offer-in');
            const outWrap = document.getElementById('lan-answer-out-wrap');
            const outEl = document.getElementById('lan-answer-out');
            const statusEl = document.getElementById('lan-guest-status');

            try {
                const data = decodeSignal(inEl.value, 'AETHEL-OFFER-');
                this.leaveLobby(true);
                this.role = 'guest';
                this.roomId = data.r;

                const pc = new RTCPeerConnection({ iceServers: [] });
                this.pendingGuestPC = pc;

                pc.ondatachannel = (ev) => {
                    const dc = ev.channel;
                    const hostPeer = this.registerPeer(data.h, data.n, data.c, 'webrtc', pc, dc);
                    this.wireDataChannel(hostPeer, dc);
                };

                await pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await this.waitForIceGathering(pc, 2000);

                outEl.value = encodeSignal('AETHEL-ANS-', {
                    r: this.roomId,
                    p: this.peerId,
                    n: this.playerName,
                    c: this.playerColor,
                    sdp: pc.localDescription.sdp
                });
                outWrap.style.display = 'flex';
                document.getElementById('lan-leave-btn').style.display = 'inline-block';
                document.getElementById('lan-room-badge').innerText = `Room ${this.roomId} · JOINING`;
                statusEl.innerText = `Send Join Code to ${data.n}.`;
                this.renderRoster();
            } catch (err) {
                statusEl.innerText = 'Invalid Invite Code.';
            }
        }

        wireDataChannel(peerObj, dc) {
            dc.onopen = () => {
                this.sendToPeer(peerObj, {
                    type: 'hello',
                    id: this.peerId,
                    name: this.playerName,
                    color: this.playerColor
                });
                const statusEl = this.role === 'host'
                    ? document.getElementById('lan-host-status')
                    : document.getElementById('lan-guest-status');
                if (statusEl) statusEl.innerText = `✅ Connected to ${peerObj.name}!`;
                document.getElementById('lan-room-badge').innerText = `Room ${this.roomId} · ${this.role.toUpperCase()} (${this.peers.size + 1})`;
                this.renderRoster();
                this.addChatLine('System', `${peerObj.name} joined the Quest party.`, '#69f0ae');
                if (this.inMatch && this.role === 'host') {
                    this.sendToPeer(peerObj, { type: 'start_match' });
                }
            };
            dc.onmessage = (ev) => {
                try {
                    const msg = JSON.parse(ev.data);
                    this.handleNetMessage(peerObj.id, msg);
                } catch (e) {}
            };
            dc.onclose = () => this.removePeer(peerObj.id);
        }

        joinViaBroadcast(room) {
            this.leaveLobby(true);
            this.role = 'guest';
            this.roomId = room.roomId;

            this.registerPeer(room.hostId, room.hostName, '#ffd783', 'bc', null, null);
            document.getElementById('lan-leave-btn').style.display = 'inline-block';
            document.getElementById('lan-room-badge').innerText = `Room ${this.roomId} · GUEST`;
            document.getElementById('lan-guest-status').innerText = `✅ Connected to ${room.hostName}!`;

            this.bc.postMessage({
                kind: 'bc_join',
                roomId: this.roomId,
                from: this.peerId,
                name: this.playerName,
                color: this.playerColor
            });
            this.renderRoster();
        }

        handleBroadcastMessage(data) {
            if (!data || data.from === this.peerId) return;

            if (data.kind === 'room_beacon' && data.hostId !== this.peerId) {
                this.discoveredRooms.set(data.roomId, Object.assign({}, data, { lastSeen: Date.now() }));
                if (window.lanLobbyOpen) this.renderDiscoveredRooms();
                return;
            }

            if (data.kind === 'bc_join' && this.role === 'host' && data.roomId === this.roomId) {
                const peerObj = this.registerPeer(data.from, data.name, data.color, 'bc', null, null);
                this.bc.postMessage({
                    kind: 'bc_welcome',
                    roomId: this.roomId,
                    to: data.from,
                    from: this.peerId,
                    name: this.playerName,
                    color: this.playerColor
                });
                document.getElementById('lan-host-status').innerText = `✅ ${data.name} joined!`;
                document.getElementById('lan-room-badge').innerText = `Room ${this.roomId} · HOST (${this.peers.size + 1})`;
                this.renderRoster();
                this.addChatLine('System', `${data.name} joined the Quest party.`, '#69f0ae');
                if (this.inMatch) {
                    this.sendToPeer(peerObj, { type: 'start_match' });
                }
                return;
            }

            if (data.kind === 'bc_welcome' && this.role === 'guest' && data.to === this.peerId && data.roomId === this.roomId) {
                const p = this.peers.get(data.from);
                if (p) { p.name = data.name; p.color = data.color; }
                this.renderRoster();
                return;
            }

            if (data.kind === 'bc_packet' && data.roomId === this.roomId) {
                if (data.to && data.to !== this.peerId) return;
                this.handleNetMessage(data.from, data.payload);
            }
        }

        startDiscoveryLoop() {
            if (this.httpRelayAvailable) {
                this.pollServerRelay();
                this.serverPollTimer = setInterval(() => this.pollServerRelay(), 180);
            }
            setInterval(() => {
                const now = Date.now();
                let changed = false;
                for (const [id, r] of this.discoveredRooms.entries()) {
                    if (now - r.lastSeen > 3500) {
                        this.discoveredRooms.delete(id);
                        changed = true;
                    }
                }
                if (changed && window.lanLobbyOpen) this.renderDiscoveredRooms();
            }, 1500);
        }

        renderDiscoveredRooms() {
            const list = document.getElementById('lan-discovered-list');
            if (!list) return;
            if (this.discoveredRooms.size === 0) {
                list.innerHTML = '<span>No open Quest lobbies discovered yet. Click "Create Quest Lobby" or open another tab.</span>';
                return;
            }
            list.innerHTML = '';
            this.discoveredRooms.forEach((room) => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:rgba(128,222,234,0.08); border:1px solid rgba(128,222,234,0.3); border-radius:6px;';
                row.innerHTML = `
                    <div>
                        <strong style="color:#ffd783;">${room.roomId}</strong> · Host: <span style="color:#e0f7fa;">${room.hostName}</span>
                        <div style="font-size:11px; color:#9ebbc2;">Quest Game Together · ${room.playerCount} player(s)</div>
                    </div>
                    <button type="button" class="inventory-btn" style="padding:6px 14px; border-color:#69f0ae; color:#69f0ae;">Join</button>
                `;
                row.querySelector('button').addEventListener('click', () => this.joinViaBroadcast(room));
                list.appendChild(row);
            });
        }

        async pollServerRelay() {
            if (!this.httpRelayAvailable) return;
            try {
                const pkts = this.outboundQueue.splice(0, this.outboundQueue.length);
                const st = (this.inMatch && window.player && window.camera) ? this.buildLocalStatePacket() : null;
                const res = await fetch('/lan/sync', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        from: this.peerId,
                        name: this.playerName,
                        color: this.playerColor,
                        state: st,
                        packets: pkts
                    })
                });
                if (!res.ok) return;
                const data = await res.json();

                if (data.started && !this.inMatch && this.role !== 'host') {
                    this.launchQuestTogether();
                }

                if (Array.isArray(data.peers)) {
                    let rosterChanged = false;
                    data.peers.forEach((p) => {
                        if (!p || !p.id || p.id === this.peerId) return;
                        const existed = this.peers.has(p.id);
                        const peer = this.registerPeer(p.id, p.name, p.color, 'server');
                        if (!existed) rosterChanged = true;
                        if (p.state && typeof p.state.x === 'number') {
                            peer.targetPos = { x: p.state.x, y: p.state.y, z: p.state.z };
                            peer.targetYaw = p.state.yaw || 0;
                            peer.hp = p.state.hp;
                            peer.maxHp = p.state.maxHp || 100;
                            peer.swinging = !!p.state.swinging;
                        }
                    });
                    if (rosterChanged) this.renderRoster();
                }

                if (Array.isArray(data.messages)) {
                    data.messages.forEach((msg) => {
                        if (!msg) return;
                        if (msg.type === 'peer_left') {
                            this.removePeer(msg.id);
                        } else {
                            this.handleNetMessage(msg.from || msg.id, msg);
                        }
                    });
                }
            } catch (e) {}
        }

        registerPeer(id, name, color, transport, pc, dc) {
            let peer = this.peers.get(id);
            if (!peer) {
                peer = {
                    id, name: name || 'Player', color: color || '#42a5f5',
                    transport, pc, dc,
                    hp: 100, maxHp: 100,
                    swinging: false,
                    targetPos: null, targetYaw: 0,
                    avatar: null
                };
                this.peers.set(id, peer);
            } else {
                peer.name = name || peer.name;
                peer.color = color || peer.color;
                peer.transport = transport;
                if (pc) peer.pc = pc;
                if (dc) peer.dc = dc;
            }
            return peer;
        }

        removePeer(id) {
            const peer = this.peers.get(id);
            if (!peer) return;
            if (peer.avatar && peer.avatar.parent) peer.avatar.parent.remove(peer.avatar);
            try { peer.dc?.close(); peer.pc?.close(); } catch (e) {}
            this.peers.delete(id);
            this.renderRoster();
            this.updateMatchHUD();
            this.addChatLine('System', `${peer.name} left the Quest party.`, '#ff8a80');
        }

        leaveLobby(silent = false) {
            if (this.beaconTimer) { clearInterval(this.beaconTimer); this.beaconTimer = null; }
            if (this.syncTimer) { clearInterval(this.syncTimer); this.syncTimer = null; }
            this.peers.forEach((peer) => {
                if (peer.avatar && peer.avatar.parent) peer.avatar.parent.remove(peer.avatar);
                try { peer.dc?.close(); peer.pc?.close(); } catch (e) {}
            });
            this.peers.clear();
            try { this.pendingOfferPC?.pc?.close(); } catch (e) {}
            try { this.pendingGuestPC?.close(); } catch (e) {}
            this.pendingOfferPC = null;
            this.pendingGuestPC = null;
            this.role = null;
            this.roomId = null;
            this.inMatch = false;
            window.lanMatchConfig = null;
            if (this.hudEl) this.hudEl.style.display = 'none';
            if (this.chatEl) this.chatEl.style.display = 'none';
            const ss = document.getElementById('start-screen');
            if (ss && !silent) {
                ss.style.display = 'flex';
                ss.classList.remove('hidden');
            }
            if (!silent) {
                document.getElementById('lan-host-webrtc-box').style.display = 'none';
                document.getElementById('lan-leave-btn').style.display = 'none';
                document.getElementById('lan-start-match-btn').style.display = 'none';
                document.getElementById('lan-room-badge').innerText = 'Not in a lobby';
                this.renderRoster();
            }
        }

        renderRoster() {
            const list = document.getElementById('lan-roster-list');
            if (!list) return;
            const chips = [];
            chips.push(`<span style="padding:5px 10px; border-radius:14px; background:rgba(128,222,234,0.14); border:1px solid ${this.playerColor}; color:#e0f7fa;">● ${this.playerName} (You${this.role === 'host' ? ' · Host' : ''})</span>`);
            this.peers.forEach((p) => {
                chips.push(`<span style="padding:5px 10px; border-radius:14px; background:rgba(255,215,131,0.12); border:1px solid ${p.color}; color:#ffd783;">● ${p.name}</span>`);
            });
            list.innerHTML = chips.join('');
        }

        sendToPeer(peer, payload) {
            if (peer.transport === 'bc' && this.bc) {
                this.bc.postMessage({
                    kind: 'bc_packet',
                    roomId: this.roomId,
                    from: this.peerId,
                    to: peer.id,
                    payload
                });
            } else if (peer.dc && peer.dc.readyState === 'open') {
                try { peer.dc.send(JSON.stringify(payload)); } catch (e) {}
            }
        }

        broadcast(payload, excludeId = null) {
            if (this.httpRelayAvailable) {
                this.outboundQueue.push(Object.assign({ from: this.peerId }, payload));
            }
            this.peers.forEach((peer) => {
                if (peer.id !== excludeId) this.sendToPeer(peer, payload);
            });
        }

        handleNetMessage(fromId, msg) {
            if (!msg || !msg.type) return;

            if (msg.type === 'hello') {
                this.registerPeer(msg.id || fromId, msg.name, msg.color, this.peers.get(fromId)?.transport || 'webrtc');
                this.renderRoster();
                return;
            }

            if (msg.type === 'start_match') {
                this.launchQuestTogether();
                return;
            }

            if (msg.type === 'state') {
                const senderId = msg.id || fromId;
                if (senderId === this.peerId) return;
                const peer = this.registerPeer(senderId, msg.name, msg.color, this.peers.get(fromId)?.transport || 'webrtc');
                peer.targetPos = { x: msg.x, y: msg.y, z: msg.z };
                peer.targetYaw = msg.yaw || 0;
                peer.hp = msg.hp;
                peer.maxHp = msg.maxHp || 100;
                peer.swinging = !!msg.swinging;

                if (typeof msg.questIndex === 'number' && typeof window.currentQuestIndex === 'number') {
                    if (msg.questIndex > window.currentQuestIndex && window.mainQuests && window.mainQuests[msg.questIndex]) {
                        window.currentQuestIndex = msg.questIndex;
                        if (typeof window.updateQuestLogUI === 'function') window.updateQuestLogUI();
                    }
                }

                if (this.role === 'host') this.broadcast(msg, fromId);
                return;
            }

            if (msg.type === 'chat') {
                this.addChatLine(msg.name || 'Player', msg.text || '', msg.color || '#80deea');
                if (this.role === 'host') this.broadcast(msg, fromId);
            }
        }

        hostStartMatch() {
            if (!this.role) this.role = 'host';
            if (this.httpRelayAvailable) {
                fetch('/lan/config', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        from: this.peerId,
                        hostId: this.peerId,
                        hostName: this.playerName,
                        cfg: { mode: 'quest' },
                        started: true
                    })
                }).catch(() => {});
            }
            this.peers.forEach((peer) => {
                this.sendToPeer(peer, { type: 'start_match' });
            });
            this.launchQuestTogether();
        }

        launchQuestTogether() {
            this.inMatch = true;
            this.closeLobby();

            window.lanMatchConfig = { roomId: this.roomId, mode: 'quest' };
            if (typeof window.selectGameMode === 'function') window.selectGameMode('quest');
            window.gameStarted = true;

            const ql = document.getElementById('quest-log');
            if (ql) ql.style.display = 'block';
            if (typeof window.updateQuestLogUI === 'function') window.updateQuestLogUI();

            const ss = document.getElementById('start-screen');
            if (ss) {
                ss.classList.add('hidden');
                ss.style.display = 'none';
            }

            if (!window.touchMode && window.controls && typeof window.controls.lock === 'function') {
                try { window.controls.lock(); } catch (e) {}
            }

            this.hudEl.style.display = 'block';
            this.chatEl.style.display = 'block';
            this.addChatLine('System', 'Quest Game Together started! You can see party members in the world.', '#ffd783');

            if (this.syncTimer) clearInterval(this.syncTimer);
            this.syncTimer = setInterval(() => this.broadcastLocalState(), 50);
            this.updateMatchHUD();
        }

        buildLocalStatePacket() {
            const dir = new window.THREE.Vector3();
            window.camera.getWorldDirection(dir);
            const yaw = Math.atan2(dir.x, dir.z);
            return {
                type: 'state',
                id: this.peerId,
                name: this.playerName,
                color: this.playerColor,
                x: Number(window.player.x.toFixed(2)),
                y: Number(window.player.y.toFixed(2)),
                z: Number(window.player.z.toFixed(2)),
                yaw: Number(yaw.toFixed(3)),
                hp: Math.round(window.player.hp),
                maxHp: Math.round(window.player.maxHp),
                swinging: this._recentlySwung || false,
                questIndex: typeof window.currentQuestIndex === 'number' ? window.currentQuestIndex : 0
            };
        }

        broadcastLocalState() {
            if (!this.inMatch || !window.player || !window.camera) return;
            this.broadcast(this.buildLocalStatePacket());
            this._recentlySwung = false;
        }

        createRemoteAvatar(peer) {
            const THREE = window.THREE;
            const grp = new THREE.Group();
            const colorHex = new THREE.Color(peer.color || '#42a5f5');
            const armorMat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.45, roughness: 0.4 });
            const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.85, roughness: 0.25 });
            const capeMat = new THREE.MeshStandardMaterial({ color: colorHex.clone().multiplyScalar(0.55), roughness: 0.9, side: THREE.DoubleSide });

            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.44, 1.0, 14), armorMat);
            torso.position.y = 1.15;
            const cape = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.95, 0.08), capeMat);
            cape.position.set(0, 1.05, -0.35);
            cape.rotation.x = 0.14;

            const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), steelMat);
            head.position.y = 1.88;
            const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.14), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
            visor.position.set(0, 1.89, 0.26);

            const legs = [-0.17, 0.17].map(x => {
                const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.72, 10), steelMat);
                leg.position.set(x, 0.36, 0);
                grp.add(leg);
                return leg;
            });

            const armPivot = new THREE.Group();
            armPivot.position.set(0.45, 1.45, 0.05);
            const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.55, 8), armorMat);
            arm.position.y = -0.25;
            const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.25, 0.06), new THREE.MeshStandardMaterial({ color: 0x80deea, emissive: 0x00bcd4, emissiveIntensity: 1.5, metalness: 0.85 }));
            blade.position.set(0, -0.45, 0.45);
            blade.rotation.x = Math.PI / 2.2;
            armPivot.add(arm, blade);

            const tagCanvas = document.createElement('canvas');
            tagCanvas.width = 256; tagCanvas.height = 72;
            const tagTex = new THREE.CanvasTexture(tagCanvas);
            const tagMat = new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthTest: false });
            const tagSprite = new THREE.Sprite(tagMat);
            tagSprite.scale.set(2.5, 0.72, 1);
            tagSprite.position.y = 2.75;

            const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: colorHex }));
            beacon.position.y = 2.35;

            grp.add(torso, cape, head, visor, armPivot, tagSprite, beacon);
            grp.userData = { legs, armPivot, tagCanvas, tagTex, lastHpDrawn: -1, walkPhase: 0, swingTimer: 0 };
            this.redrawAvatarTag(peer, grp);
            return grp;
        }

        redrawAvatarTag(peer, grp) {
            const { tagCanvas, tagTex } = grp.userData;
            const ctx = tagCanvas.getContext('2d');
            ctx.clearRect(0, 0, 256, 72);
            ctx.fillStyle = 'rgba(4, 14, 24, 0.82)';
            ctx.beginPath();
            ctx.roundRect(14, 6, 228, 56, 12);
            ctx.fill();
            ctx.strokeStyle = peer.color || '#80deea';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = '#e0f7fa';
            ctx.font = 'bold 22px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText((peer.name || 'Player').slice(0, 16), 128, 31);

            const pct = Math.max(0, Math.min(1, (peer.hp || 0) / Math.max(1, peer.maxHp || 100)));
            ctx.fillStyle = 'rgba(0,0,0,0.65)';
            ctx.fillRect(34, 42, 188, 11);
            ctx.fillStyle = pct > 0.4 ? '#69f0ae' : '#ff5252';
            ctx.fillRect(34, 42, Math.round(188 * pct), 11);
            tagTex.needsUpdate = true;
            grp.userData.lastHpDrawn = peer.hp;
        }

        hookInputs() {
            if (window._lanQuestListenersAttached) return;
            window._lanQuestListenersAttached = true;

            window.addEventListener('mousedown', (e) => {
                if (!this.inMatch || !window.gameStarted || this.chatOpen) return;
                const target = e.target;
                const onUi = target && (target.closest('#lan-lobby-overlay') || target.closest('#lan-chat-box') || target.closest('#game-settings-modal') || target.tagName === 'BUTTON' || target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA');
                if (!onUi && !window.touchMode && window.controls && !window.controls.isLocked) {
                    try { window.controls.lock(); } catch (err) {}
                }
                if (e.button === 0) {
                    this._recentlySwung = true;
                }
            });
        }

        updateMatchHUD() {
            if (!this.inMatch || !this.hudEl) return;
            const container = document.getElementById('lan-hud-players');
            if (!container) return;
            const rows = [];
            const myHp = window.player ? Math.round(window.player.hp) : 100;
            rows.push(`
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span style="color:#80deea; font-weight:bold;">● ${this.playerName}</span>
                    <span style="color:#ffd783;">${myHp} HP</span>
                </div>
            `);
            this.peers.forEach((p) => {
                rows.push(`
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span style="color:${p.color};">● ${p.name}</span>
                        <span style="color:#c4dce3;">${Math.round(p.hp)} HP</span>
                    </div>
                `);
            });
            container.innerHTML = rows.join('');
        }

        openChat() {
            this.chatOpen = true;
            const input = document.getElementById('lan-chat-input');
            if (window.controls && window.controls.isLocked) {
                try { window.controls.unlock(); } catch (e) {}
            }
            input.style.display = 'block';
            input.focus();
        }

        closeChat() {
            this.chatOpen = false;
            const input = document.getElementById('lan-chat-input');
            input.style.display = 'none';
            input.blur();
            if (window.gameStarted && !window.touchMode && window.controls && typeof window.controls.lock === 'function') {
                setTimeout(() => { try { window.controls.lock(); } catch (e) {} }, 60);
            }
        }

        sendChat(text) {
            this.addChatLine(this.playerName, text, this.playerColor);
            this.broadcast({
                type: 'chat',
                name: this.playerName,
                color: this.playerColor,
                text
            });
        }

        addChatLine(sender, text, color = '#80deea') {
            const log = document.getElementById('lan-chat-log');
            if (!log) return;
            const line = document.createElement('div');
            line.style.cssText = 'padding:4px 8px; border-radius:6px; background:rgba(4,12,20,0.72); color:#e0f7fa; text-shadow:0 1px 3px #000;';
            line.innerHTML = `<strong style="color:${color};">${sender}:</strong> <span></span>`;
            line.querySelector('span').textContent = text;
            log.appendChild(line);
            while (log.children.length > 6) log.firstChild.remove();
        }

        update(dt) {
            if (!this.inMatch || !window.THREE) return;
            const activeScene = (window.getActiveScene ? window.getActiveScene() : window.scene);
            if (!activeScene) return;

            let hudNeedsRefresh = false;
            let idx = 1;
            this.peers.forEach((peer) => {
                if (!peer.targetPos) {
                    const px = (window.player?.x || 50) + idx * 2.5;
                    const pz = (window.player?.z || 50) + idx * 2.5;
                    const py = (typeof window.getFloorY === 'function') ? window.getFloorY(px, pz, window.player?.y || 15) + 1.7 : (window.player?.y || 15);
                    peer.targetPos = { x: px, y: py, z: pz };
                    idx++;
                }
                if (!peer.avatar) {
                    peer.avatar = this.createRemoteAvatar(peer);
                    peer.avatar.position.set(peer.targetPos.x, peer.targetPos.y - 1.7, peer.targetPos.z);
                    activeScene.add(peer.avatar);
                    hudNeedsRefresh = true;
                } else if (peer.avatar.parent !== activeScene) {
                    activeScene.add(peer.avatar);
                }

                const av = peer.avatar;
                const tx = peer.targetPos.x;
                const ty = peer.targetPos.y - 1.7;
                const tz = peer.targetPos.z;
                const moveDist = Math.hypot(tx - av.position.x, tz - av.position.z);

                const lerpFactor = Math.min(1, dt * 14);
                av.position.x += (tx - av.position.x) * lerpFactor;
                av.position.y += (ty - av.position.y) * lerpFactor;
                av.position.z += (tz - av.position.z) * lerpFactor;

                const diff = Math.atan2(Math.sin(peer.targetYaw - av.rotation.y), Math.cos(peer.targetYaw - av.rotation.y));
                av.rotation.y += diff * lerpFactor;

                if (moveDist > 0.04) {
                    av.userData.walkPhase += dt * 10;
                    av.userData.legs[0].rotation.x = Math.sin(av.userData.walkPhase) * 0.55;
                    av.userData.legs[1].rotation.x = -Math.sin(av.userData.walkPhase) * 0.55;
                } else {
                    av.userData.legs[0].rotation.x *= 0.82;
                    av.userData.legs[1].rotation.x *= 0.82;
                }

                if (peer.swinging) {
                    av.userData.swingTimer = 0.28;
                    peer.swinging = false;
                }
                if (av.userData.swingTimer > 0) {
                    av.userData.swingTimer = Math.max(0, av.userData.swingTimer - dt);
                    av.userData.armPivot.rotation.x = -Math.sin((av.userData.swingTimer / 0.28) * Math.PI) * 1.65;
                } else {
                    av.userData.armPivot.rotation.x = 0;
                }

                if (av.userData.lastHpDrawn !== peer.hp) {
                    this.redrawAvatarTag(peer, av);
                    hudNeedsRefresh = true;
                }
            });

            if (hudNeedsRefresh) this.updateMatchHUD();
        }
    }

    whenGameReady(() => {
        const lanLobby = new LanQuestLobby();
        lanLobby.hookInputs();
        window.lanBattleLobby = lanLobby;

        let lastT = performance.now();
        function lanTick() {
            requestAnimationFrame(lanTick);
            const now = performance.now();
            const dt = Math.min(0.1, (now - lastT) / 1000);
            lastT = now;
            lanLobby.update(dt);
        }
        lanTick();
    });
})();
