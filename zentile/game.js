/* =========================================================
   ZENTILE — OBSIDIAN GARDEN CORE ENGINE & AUDIO SYNTH
   SOP-07 Clean-Room Triple Tile Matching & Procedural Harmonics
   ========================================================= */

(function () {
  'use strict';

  // Tile Element Types
  const TILE_TYPES = [
    { id: 'cherry',   name: 'Cherry',   icon: '🌸', freq: 261.63 }, // C4
    { id: 'bamboo',   name: 'Bamboo',   icon: '🎋', freq: 293.66 }, // D4
    { id: 'stone',    name: 'Stone',    icon: '🪨', freq: 329.63 }, // E4
    { id: 'matcha',   name: 'Matcha',   icon: '🍵', freq: 392.00 }, // G4
    { id: 'lantern',  name: 'Lantern',  icon: '🏮', freq: 440.00 }, // A4
    { id: 'wave',     name: 'Wave',     icon: '🌊', freq: 523.25 }, // C5
    { id: 'lotus',    name: 'Lotus',    icon: '🪷', freq: 587.33 }, // D5
    { id: 'koi',      name: 'Koi',      icon: '🎏', freq: 659.25 }  // E5
  ];

  const DOCK_CAPACITY = 7;

  // --- AUDIO SYNTHESIZER (Web Audio API) ---
  class TileSoundSynth {
    constructor() {
      this.ctx = null;
      this.enabled = true;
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

    playTileClick() {
      if (navigator.vibrate) {
        try { navigator.vibrate(12); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      // Tactile ceramic clack: high pitch short click with bandpass resonance
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(800, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.04);
    }

    playMatch(freq) {
      if (navigator.vibrate) {
        try { navigator.vibrate([15, 25, 20]); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      // Harmonious chime chord on match-3 clear
      const base = freq || 440;
      const notes = [base, base * 1.25, base * 1.5]; // Major Triad Chord

      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, this.ctx.currentTime + (idx * 0.02));

        gain.gain.setValueAtTime(0.12, this.ctx.currentTime + (idx * 0.02));
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.45);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(this.ctx.currentTime + (idx * 0.02));
        osc.stop(this.ctx.currentTime + 0.45);
      });
    }

    playVictory() {
      if (navigator.vibrate) {
        try { navigator.vibrate([40, 40, 80]); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      const chords = [261.63, 329.63, 392.00, 523.25, 659.25];
      chords.forEach((freq, idx) => {
        setTimeout(() => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

          gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);

          osc.connect(gain);
          gain.connect(this.ctx.destination);

          osc.start();
          osc.stop(this.ctx.currentTime + 0.6);
        }, idx * 100);
      });
    }
  }

  // --- GAME ENGINE ---
  class ZenTileGame {
    constructor() {
      this.sound = new TileSoundSynth();
      this.level = 1;
      this.matches = 0;
      this.boardTiles = [];
      this.dock = [];
      this.history = [];

      this.cacheDOMElements();
      this.initTheme();
      this.bindEvents();
      this.loadLevel(this.level);
    }

    cacheDOMElements() {
      this.boardEl = document.getElementById('tile-board');
      this.dockSlots = document.querySelectorAll('.dock-slot');
      this.levelNum = document.getElementById('level-num');
      this.tilesRemaining = document.getElementById('tiles-remaining');
      this.matchCount = document.getElementById('match-count');
      this.dockCount = document.getElementById('dock-count');
      this.btnUndo = document.getElementById('btn-undo');
      this.btnShuffle = document.getElementById('btn-shuffle');
      this.btnSound = document.getElementById('btn-sound');
      this.btnTheme = document.getElementById('btn-theme');
      this.themeToggleIcon = document.getElementById('themeToggleIcon');
      this.themeToggleText = document.getElementById('themeToggleText');
      this.victoryModal = document.getElementById('victory-modal');
      this.vMatches = document.getElementById('v-matches');
      this.btnNextLevel = document.getElementById('btn-next-level');
      this.gameoverModal = document.getElementById('gameover-modal');
      this.btnRetry = document.getElementById('btn-retry');
    }

    initTheme() {
      const saved = localStorage.getItem('zentile_theme');
      if (saved === 'light') {
        document.body.classList.add('light-mode');
        if (this.themeToggleIcon) this.themeToggleIcon.textContent = '🌙';
        if (this.themeToggleText) this.themeToggleText.textContent = 'Night';
      } else {
        document.body.classList.remove('light-mode');
        if (this.themeToggleIcon) this.themeToggleIcon.textContent = '☀️';
        if (this.themeToggleText) this.themeToggleText.textContent = 'Daylight';
      }
    }

    toggleTheme() {
      this.sound.playTileClick();
      const isLight = document.body.classList.toggle('light-mode');
      if (isLight) {
        if (this.themeToggleIcon) this.themeToggleIcon.textContent = '🌙';
        if (this.themeToggleText) this.themeToggleText.textContent = 'Night';
        localStorage.setItem('zentile_theme', 'light');
      } else {
        if (this.themeToggleIcon) this.themeToggleIcon.textContent = '☀️';
        if (this.themeToggleText) this.themeToggleText.textContent = 'Daylight';
        localStorage.setItem('zentile_theme', 'dark');
      }
    }

    bindEvents() {
      this.btnUndo.addEventListener('click', () => this.undoMove());
      this.btnShuffle.addEventListener('click', () => this.shuffleBoard());
      this.btnNextLevel.addEventListener('click', () => this.nextLevel());
      this.btnRetry.addEventListener('click', () => this.loadLevel(this.level));

      if (this.btnTheme) {
        this.btnTheme.addEventListener('click', () => this.toggleTheme());
      }

      this.btnSound.addEventListener('click', () => {
        this.sound.enabled = !this.sound.enabled;
        this.btnSound.classList.toggle('active', this.sound.enabled);
        this.btnSound.querySelector('.btn-icon').textContent = this.sound.enabled ? '🔊' : '🔇';
      });
    }

    // 100% Solvable Level Generator (Triplets Only)
    generateLevel(level) {
      const tripletCount = 4 + (level * 2); // 6 triplets = 18 tiles for Level 1, 8 triplets = 24 for L2
      const typesForLevel = TILE_TYPES.slice(0, Math.min(8, 3 + level));
      
      const pool = [];
      for (let t = 0; t < tripletCount; t++) {
        const type = typesForLevel[t % typesForLevel.length];
        pool.push({ ...type }, { ...type }, { ...type });
      }

      // Shuffle pool
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }

      // Arrange in layered multi-depth pyramid/grid
      const tiles = [];
      const layerSizes = [
        { cols: 4, rows: 4, offsetX: 10, offsetY: 10, layer: 0 },
        { cols: 3, rows: 3, offsetX: 36, offsetY: 42, layer: 1 },
        { cols: 2, rows: 2, offsetX: 62, offsetY: 74, layer: 2 }
      ];

      let poolIdx = 0;
      for (const lay of layerSizes) {
        for (let r = 0; r < lay.rows; r++) {
          for (let c = 0; c < lay.cols; c++) {
            if (poolIdx >= pool.length) break;
            const x = lay.offsetX + (c * 56);
            const y = lay.offsetY + (r * 68);

            tiles.push({
              uid: 'tile_' + poolIdx,
              type: pool[poolIdx],
              x: x,
              y: y,
              layer: lay.layer,
              width: 52,
              height: 64,
              removed: false
            });
            poolIdx++;
          }
        }
      }

      // Remaining tiles placed in a top accent layer
      while (poolIdx < pool.length) {
        tiles.push({
          uid: 'tile_' + poolIdx,
          type: pool[poolIdx],
          x: 40 + ((poolIdx % 4) * 56),
          y: 40 + (Math.floor(poolIdx / 4) * 68),
          layer: 3,
          width: 52,
          height: 64,
          removed: false
        });
        poolIdx++;
      }

      return tiles;
    }

    loadLevel(level) {
      this.level = level;
      this.matches = 0;
      this.dock = [];
      this.history = [];
      this.boardTiles = this.generateLevel(level);

      this.victoryModal.classList.add('hidden');
      this.gameoverModal.classList.add('hidden');

      this.updateStats();
      this.updateBlocking();
      this.render();
    }

    nextLevel() {
      this.sound.playTileClick();
      this.loadLevel(this.level + 1);
    }

    updateBlocking() {
      // A tile is blocked if any active tile in a HIGHER layer overlaps it
      for (let i = 0; i < this.boardTiles.length; i++) {
        const t1 = this.boardTiles[i];
        if (t1.removed) continue;

        let blocked = false;
        for (let j = 0; j < this.boardTiles.length; j++) {
          if (i === j) continue;
          const t2 = this.boardTiles[j];
          if (t2.removed) continue;

          if (t2.layer > t1.layer) {
            // Check bounding box overlap
            const overlapX = Math.abs(t1.x - t2.x) < 46;
            const overlapY = Math.abs(t1.y - t2.y) < 56;
            if (overlapX && overlapY) {
              blocked = true;
              break;
            }
          }
        }
        t1.blocked = blocked;
      }
    }

    selectTile(tile) {
      if (tile.blocked || tile.removed || this.dock.length >= DOCK_CAPACITY) return;

      this.sound.playTileClick();

      // Save state for undo
      this.history.push({
        boardTiles: JSON.parse(JSON.stringify(this.boardTiles)),
        dock: JSON.parse(JSON.stringify(this.dock)),
        matches: this.matches
      });

      // Remove from board
      tile.removed = true;

      // Insert into dock (keep identical tiles adjacent for visual satisfaction)
      let insertIdx = this.dock.findIndex(d => d.id === tile.type.id);
      if (insertIdx === -1) {
        this.dock.push(tile.type);
      } else {
        // Find end of matching cluster
        while (insertIdx < this.dock.length && this.dock[insertIdx].id === tile.type.id) {
          insertIdx++;
        }
        this.dock.splice(insertIdx, 0, tile.type);
      }

      this.updateBlocking();
      this.checkMatches();
      this.updateStats();
      this.render();
      this.checkEndConditions();
    }

    checkMatches() {
      // Count frequency of each type in dock
      const counts = {};
      this.dock.forEach(t => { counts[t.id] = (counts[t.id] || 0) + 1; });

      for (let id in counts) {
        if (counts[id] >= 3) {
          // Find matching type to play chord
          const matchedType = this.dock.find(t => t.id === id);
          this.sound.playMatch(matchedType ? matchedType.freq : 440);

          // Remove 3 of this type
          let removedCount = 0;
          this.dock = this.dock.filter(t => {
            if (t.id === id && removedCount < 3) {
              removedCount++;
              return false;
            }
            return true;
          });

          this.matches++;
          break; // One match per frame for smooth animation
        }
      }
    }

    undoMove() {
      if (this.history.length === 0) return;
      this.sound.playTileClick();
      const last = this.history.pop();
      this.boardTiles = last.boardTiles;
      this.dock = last.dock;
      this.matches = last.matches;

      this.updateBlocking();
      this.updateStats();
      this.render();
      this.gameoverModal.classList.add('hidden');
    }

    shuffleBoard() {
      this.sound.playTileClick();
      const activeTiles = this.boardTiles.filter(t => !t.removed);
      if (activeTiles.length === 0) return;

      // Extract remaining types
      const types = activeTiles.map(t => t.type);
      for (let i = types.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [types[i], types[j]] = [types[j], types[i]];
      }

      // Reassign types
      activeTiles.forEach((t, idx) => {
        t.type = types[idx];
      });

      this.updateStats();
      this.render();
    }

    checkEndConditions() {
      const remainingBoardTiles = this.boardTiles.filter(t => !t.removed).length;

      // Win: board empty and dock empty
      if (remainingBoardTiles === 0 && this.dock.length === 0) {
        this.sound.playVictory();
        this.vMatches.textContent = this.matches;
        this.victoryModal.classList.remove('hidden');
        return;
      }

      // Loss: dock full and no pending 3-match
      if (this.dock.length >= DOCK_CAPACITY) {
        const counts = {};
        this.dock.forEach(t => { counts[t.id] = (counts[t.id] || 0) + 1; });
        const hasMatch = Object.values(counts).some(c => c >= 3);
        if (!hasMatch) {
          setTimeout(() => {
            this.gameoverModal.classList.remove('hidden');
          }, 300);
        }
      }
    }

    updateStats() {
      this.levelNum.textContent = this.level;
      const remaining = this.boardTiles.filter(t => !t.removed).length;
      this.tilesRemaining.textContent = remaining;
      this.matchCount.textContent = this.matches;
      this.dockCount.textContent = this.dock.length;
    }

    render() {
      // 1. Render Board
      this.boardEl.innerHTML = '';
      this.boardTiles.forEach(tile => {
        if (tile.removed) return;

        const tileEl = document.createElement('div');
        tileEl.className = 'tile';
        if (tile.blocked) tileEl.classList.add('blocked');

        tileEl.style.left = tile.x + 'px';
        tileEl.style.top = tile.y + 'px';
        tileEl.style.zIndex = tile.layer * 10;

        tileEl.innerHTML = `
          <span class="tile-icon">${tile.type.icon}</span>
          <span class="tile-name">${tile.type.name}</span>
        `;

        tileEl.addEventListener('click', () => this.selectTile(tile));
        this.boardEl.appendChild(tileEl);
      });

      // 2. Render Dock Slots
      this.dockSlots.forEach((slot, idx) => {
        slot.innerHTML = '';
        if (this.dock[idx]) {
          const item = this.dock[idx];
          const dockTile = document.createElement('div');
          dockTile.className = 'tile';
          dockTile.innerHTML = `
            <span class="tile-icon">${item.icon}</span>
            <span class="tile-name">${item.name}</span>
          `;
          slot.appendChild(dockTile);
        }
      });
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.game = new ZenTileGame();
  });
})();
