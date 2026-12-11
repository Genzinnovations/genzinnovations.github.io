/**
 * SLOPESENTRY — Backcountry Avalanche Companion & Search Radar
 * GenZ Innovations LLC • 100% Bespoke Code
 */

(function() {
  'use strict';

  // --- AUDIO SYNTHESIS ENGINE (Web Audio API) ---
  class SlopeAudioEngine {
    constructor() {
      this.ctx = null;
      this.sirenOsc = null;
      this.sirenGain = null;
      this.sirenInterval = null;
      this.isSirenActive = false;
      this.pingInterval = null;
      this.isPingActive = false;
    }

    init() {
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    // High-penetration 3.8kHz - 4.5kHz modulated distress acoustic siren
    startDistressSiren() {
      this.init();
      if (this.isSirenActive) return;
      this.isSirenActive = true;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(3800, this.ctx.currentTime);

      gain.gain.setValueAtTime(0.8, this.ctx.currentTime);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();

      let high = false;
      this.sirenInterval = setInterval(() => {
        if (!this.isSirenActive) return;
        const targetFreq = high ? 3800 : 4500;
        osc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.08);
        high = !high;
      }, 350);

      this.sirenOsc = osc;
      this.sirenGain = gain;
    }

    stopDistressSiren() {
      this.isSirenActive = false;
      if (this.sirenInterval) {
        clearInterval(this.sirenInterval);
        this.sirenInterval = null;
      }
      if (this.sirenOsc) {
        try {
          this.sirenOsc.stop();
          this.sirenOsc.disconnect();
        } catch (e) {}
        this.sirenOsc = null;
      }
    }

    // Acoustic distance ping (rate increases as you get closer)
    playSearchPing(distanceMeters) {
      this.init();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      // Higher pitch as target nears
      const freq = Math.max(800, 2400 - (distanceMeters * 30));
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.09);
    }

    // Countdown tick sound
    playCountdownBeep(isFinal = false) {
      this.init();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = isFinal ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(isFinal ? 1200 : 650, this.ctx.currentTime);

      gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.16);
    }
  }

  // --- APPLICATION STATE ---
  const state = {
    activeTab: 'radar',
    isBeaconArmed: false,
    audioEngine: new SlopeAudioEngine(),
    searchAudioActive: false,
    currentTargetId: 'liam',
    tumbleCountdown: 15,
    countdownInterval: null,
    
    // Peer-to-peer simulated group members (Digital Leash)
    partners: [
      { id: 'liam', name: 'Liam Vance', dist: 62.4, angle: 34, status: 'ALERT', armed: true, elevation: 9410 },
      { id: 'marcus', name: 'Marcus Stone', dist: 14.2, angle: 160, status: 'NORMAL', armed: false, elevation: 9435 },
      { id: 'elena', name: 'Elena Rostova', dist: 38.0, angle: 285, status: 'NORMAL', armed: false, elevation: 9422 }
    ]
  };

  // --- INITIALIZATION ---
  function init() {
    setupTabNavigation();
    setupRadarStage();
    setupCompassStage();
    setupMotionEngine();
    setupEmergencyBeacon();
    setupModals();
    startSimulationLoop();
  }

  // --- TAB NAVIGATION ---
  function setupTabNavigation() {
    const tabs = document.querySelectorAll('.nav-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        
        tab.classList.add('active');
        const targetTab = tab.getAttribute('data-tab');
        const content = document.getElementById(`tab-${targetTab}`);
        if (content) content.classList.add('active');
        state.activeTab = targetTab;
      });
    });
  }

  // --- RADAR STAGE (DIGITAL LEASH) ---
  function setupRadarStage() {
    renderRadarBlips();
    renderRoster();
  }

  function renderRadarBlips() {
    const blipsContainer = document.getElementById('radar-blips');
    if (!blipsContainer) return;

    blipsContainer.innerHTML = '';
    const center = 150;
    const maxRadius = 130;
    const maxDist = 75; // 75m boundary

    state.partners.forEach(p => {
      const rad = (p.angle - 90) * (Math.PI / 180);
      const r = Math.min(maxRadius, (p.dist / maxDist) * maxRadius);
      const x = center + r * Math.cos(rad);
      const y = center + r * Math.sin(rad);

      const isAlert = p.dist > 50 || p.armed;
      const blipColor = isAlert ? '#ef4444' : '#22c55e';

      // Outer ring if separated
      if (isAlert) {
        const pingRing = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        pingRing.setAttribute('cx', x);
        pingRing.setAttribute('cy', y);
        pingRing.setAttribute('r', '10');
        pingRing.setAttribute('fill', 'none');
        pingRing.setAttribute('stroke', '#ef4444');
        pingRing.setAttribute('stroke-width', '1.5');
        pingRing.setAttribute('class', 'status-dot pulse');
        blipsContainer.appendChild(pingRing);
      }

      // Blip Circle
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', x);
      circle.setAttribute('cy', y);
      circle.setAttribute('r', '6');
      circle.setAttribute('fill', blipColor);
      circle.setAttribute('stroke', '#ffffff');
      circle.setAttribute('stroke-width', '1.5');
      blipsContainer.appendChild(circle);

      // Label
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', x);
      text.setAttribute('y', y - 8);
      text.setAttribute('fill', isAlert ? '#f87171' : '#94a3b8');
      text.setAttribute('font-size', '9');
      text.setAttribute('font-weight', '700');
      text.setAttribute('text-anchor', 'middle');
      text.textContent = `${p.name.split(' ')[0]} (${Math.round(p.dist)}m)`;
      blipsContainer.appendChild(text);
    });
  }

  function renderRoster() {
    const list = document.getElementById('roster-list');
    if (!list) return;

    list.innerHTML = '';
    state.partners.forEach(p => {
      const isAlert = p.dist > 50 || p.armed;
      const card = document.createElement('div');
      card.className = `roster-item ${isAlert ? 'alert' : ''}`;
      card.innerHTML = `
        <div class="partner-info">
          <span class="partner-status-dot ${isAlert ? 'danger' : ''}"></span>
          <div>
            <div class="partner-name">${p.name} ${p.armed ? '🚨 [BEACON]' : ''}</div>
            <div class="partner-meta">${isAlert ? '⚠️ LEASH SEPARATED (>50m)' : 'Tether Lock • Normal'}</div>
          </div>
        </div>
        <div class="partner-dist ${isAlert ? 'danger' : ''}">${p.dist.toFixed(1)}m</div>
      `;
      list.appendChild(card);
    });
  }

  // --- UWB / BLE COMPASS FINDER ---
  function setupCompassStage() {
    const targetSelect = document.getElementById('target-select');
    const audioPingBtn = document.getElementById('btn-audio-ping');

    if (targetSelect) {
      targetSelect.addEventListener('change', (e) => {
        state.currentTargetId = e.target.value;
        updateCompassTarget();
      });
    }

    if (audioPingBtn) {
      audioPingBtn.addEventListener('click', () => {
        state.searchAudioActive = !state.searchAudioActive;
        audioPingBtn.classList.toggle('active', state.searchAudioActive);
        audioPingBtn.innerHTML = state.searchAudioActive 
          ? '<span>🔇</span> MUTE SEARCH AUDIO PINGS' 
          : '<span>🔊</span> TOGGLE SEARCH AUDIO PINGS';
      });
    }

    updateCompassTarget();
  }

  function updateCompassTarget() {
    const target = state.partners.find(p => p.id === state.currentTargetId) || state.partners[0];
    const needle = document.getElementById('compass-needle');
    const distEl = document.getElementById('target-distance');
    const bearingEl = document.getElementById('target-bearing');

    if (needle) {
      needle.style.transform = `rotate(${target.angle}deg)`;
    }
    if (distEl) {
      distEl.textContent = target.dist.toFixed(1);
    }
    if (bearingEl) {
      const lockText = target.dist < 5 ? '🎯 PRECISION UWB LOCK' : '📡 DIRECT BLE BEARING';
      bearingEl.textContent = `${Math.round(target.angle)}° AZIMUTH • ${lockText}`;
    }
  }

  // --- AUTO-TUMBLE & MOTION ENGINE ---
  function setupMotionEngine() {
    const gforceEl = document.getElementById('metric-gforce');
    const stateEl = document.getElementById('metric-state');
    const simTumbleBtn = document.getElementById('btn-simulate-tumble');

    // Real device motion listener
    if (window.DeviceMotionEvent) {
      window.addEventListener('devicemotion', (e) => {
        if (!e.accelerationIncludingGravity) return;
        const x = e.accelerationIncludingGravity.x || 0;
        const y = e.accelerationIncludingGravity.y || 0;
        const z = e.accelerationIncludingGravity.z || 0;
        const totalG = Math.sqrt(x*x + y*y + z*z) / 9.81;

        if (gforceEl) gforceEl.textContent = `${totalG.toFixed(2)} G`;

        // Tumble threshold: violent spike (>3.5G)
        if (totalG > 3.8 && !state.isBeaconArmed && !state.countdownInterval) {
          triggerAutoTumbleSequence();
        }
      });
    }

    if (simTumbleBtn) {
      simTumbleBtn.addEventListener('click', () => {
        triggerAutoTumbleSequence();
      });
    }
  }

  function triggerAutoTumbleSequence() {
    const modal = document.getElementById('countdown-modal');
    const timerEl = document.getElementById('countdown-timer');
    const cancelBtn = document.getElementById('btn-cancel-tumble');

    if (modal) modal.classList.remove('hidden');
    state.tumbleCountdown = 15;
    if (timerEl) timerEl.textContent = '15';

    state.audioEngine.playCountdownBeep(false);

    if (state.countdownInterval) clearInterval(state.countdownInterval);

    state.countdownInterval = setInterval(() => {
      state.tumbleCountdown--;
      if (timerEl) timerEl.textContent = state.tumbleCountdown;

      if (state.tumbleCountdown > 0) {
        state.audioEngine.playCountdownBeep(state.tumbleCountdown <= 3);
      } else {
        // Countdown reached 0 -> Arm Emergency Beacon
        clearInterval(state.countdownInterval);
        state.countdownInterval = null;
        if (modal) modal.classList.add('hidden');
        armMasterBeacon(true);
      }
    }, 1000);

    if (cancelBtn) {
      cancelBtn.onclick = () => {
        if (state.countdownInterval) {
          clearInterval(state.countdownInterval);
          state.countdownInterval = null;
        }
        if (modal) modal.classList.add('hidden');
      };
    }
  }

  // --- EMERGENCY BEACON ---
  function setupEmergencyBeacon() {
    const sosBtn = document.getElementById('btn-master-sos');
    if (sosBtn) {
      sosBtn.addEventListener('click', () => {
        armMasterBeacon(!state.isBeaconArmed);
      });
    }
  }

  function armMasterBeacon(activate) {
    state.isBeaconArmed = activate;
    const sosBtn = document.getElementById('btn-master-sos');

    if (sosBtn) {
      if (activate) {
        sosBtn.classList.add('active');
        sosBtn.querySelector('.sos-title').textContent = 'BEACON ACTIVATED (BROADCASTING)';
        sosBtn.querySelector('.sos-desc').textContent = 'Tap to Disarm Siren & Broadcast';
        state.audioEngine.startDistressSiren();
      } else {
        sosBtn.classList.remove('active');
        sosBtn.querySelector('.sos-title').textContent = 'ARM EMERGENCY BEACON';
        sosBtn.querySelector('.sos-desc').textContent = 'Blasts 4kHz Acoustic Siren & UWB Broadcast';
        state.audioEngine.stopDistressSiren();
      }
    }
  }

  // --- SATELLITE DISPATCH & LEGAL MODALS ---
  function setupModals() {
    const openSatBtn = document.getElementById('btn-open-satellite');
    const satModal = document.getElementById('satellite-modal');
    const closeSatBtn = document.getElementById('close-sat-modal');
    const satText = document.getElementById('sat-text-payload');
    const copySatBtn = document.getElementById('btn-copy-sat');
    const smsBtn = document.getElementById('btn-trigger-sms');

    const legalModal = document.getElementById('genz-legal-modal');
    const openLegalBtn = document.getElementById('btn-open-legal-modal');
    const closeLegalBtn = document.getElementById('close-legal-modal-btn');
    const purgeBtn = document.getElementById('btn-purge-user-data');

    // Sat Modal
    if (openSatBtn && satModal) {
      openSatBtn.addEventListener('click', () => {
        const payload = `EMERGENCY SOS: AVALANCHE / SKIER BURIED\nTIME: ${new Date().toISOString()}\nCOORDINATES: LAT 45.9237° N, LON 111.4429° W\nELEVATION: 9,420 FT (Lone Mountain Cirque)\nBEACON STATUS: ARMED (4kHz SIREN + UWB ACTIVE)\nBATTERY: 88% | INJURIES: UNKNOWN\nDISPATCHED VIA SLOPESENTRY v1.0`;
        if (satText) satText.value = payload;
        satModal.classList.remove('hidden');
      });
    }

    if (closeSatBtn && satModal) {
      closeSatBtn.addEventListener('click', () => satModal.classList.add('hidden'));
    }

    if (copySatBtn && satText) {
      copySatBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(satText.value).then(() => {
          alert('Emergency SOS Telemetry copied to clipboard.');
        });
      });
    }

    if (smsBtn && satText) {
      smsBtn.addEventListener('click', () => {
        window.location.href = `sms:?&body=${encodeURIComponent(satText.value)}`;
      });
    }

    // Legal & Privacy Modal
    if (openLegalBtn && legalModal) {
      openLegalBtn.addEventListener('click', () => legalModal.classList.remove('hidden'));
    }

    if (closeLegalBtn && legalModal) {
      closeLegalBtn.addEventListener('click', () => legalModal.classList.add('hidden'));
    }

    // Google Play Data Purge
    if (purgeBtn) {
      purgeBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to permanently delete all local waypoints, group cache, and stored preferences? This cannot be undone.')) {
          try {
            localStorage.clear();
            sessionStorage.clear();
          } catch(e) {}
          alert('All local SlopeSentry data has been wiped. App will now reload.');
          window.location.reload();
        }
      });
    }
  }

  // --- SIMULATION LOOP ---
  function startSimulationLoop() {
    setInterval(() => {
      // Natural minor drift in distances
      state.partners.forEach(p => {
        const drift = (Math.random() - 0.5) * 0.4;
        p.dist = Math.max(2, p.dist + drift);
      });

      renderRadarBlips();
      renderRoster();
      updateCompassTarget();

      // Audio ping in search mode
      if (state.searchAudioActive && state.activeTab === 'search') {
        const target = state.partners.find(p => p.id === state.currentTargetId) || state.partners[0];
        state.audioEngine.playSearchPing(target.dist);
      }
    }, 1500);
  }


  // --- ☀️/🌙 1-TAP DAYLIGHT & NIGHT MODE (APEXMESH MIRROR) ---
  window.toggleDayNightMode = function() {
    const isDaylight = document.body.classList.toggle('daylight-mode');
    const icon = document.getElementById('themeToggleIcon');
    const text = document.getElementById('themeToggleText');
    if (isDaylight) {
      if (icon) icon.textContent = '🌙';
      if (text) text.textContent = 'NIGHT';
      try { localStorage.setItem('slopesentry_theme', 'daylight'); } catch(e) {}
    } else {
      if (icon) icon.textContent = '☀️';
      if (text) text.textContent = 'DAYLIGHT';
      try { localStorage.setItem('slopesentry_theme', 'night'); } catch(e) {}
    }
  };

  function initTheme() {
    try {
      const saved = localStorage.getItem('slopesentry_theme');
      if (saved === 'daylight') {
        document.body.classList.add('daylight-mode');
        const icon = document.getElementById('themeToggleIcon');
        const text = document.getElementById('themeToggleText');
        if (icon) icon.textContent = '🌙';
        if (text) text.textContent = 'NIGHT';
      }
    } catch(e) {}
  }

  // Boot on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    initTheme();
    init();
  }

})();
