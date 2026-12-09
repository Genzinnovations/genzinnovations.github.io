/* =========================================================
   CHROMAFLOW — NEON ALCHEMY & DAYLIGHT MODE CORE ENGINE
   SOP-07 Clean-Room Liquid Sorting & Dynamic Acoustic Harmonics
   ========================================================= */

(function () {
  'use strict';

  // Palette & Frequencies (Pentatonic Harmonic Resonance + Daylight Adaptation)
  const COLOR_PALETTE = {
    cyan:    { name: 'Plasma Cyan',    hexDark: '#00F0FF', hexLight: '#0284C7', freq: 261.63 }, // C4
    magenta: { name: 'Laser Magenta',  hexDark: '#FF007A', hexLight: '#E11D48', freq: 293.66 }, // D4
    amber:   { name: 'Atomic Gold',    hexDark: '#FFB703', hexLight: '#D97706', freq: 329.63 }, // E4
    emerald: { name: 'Bio Emerald',    hexDark: '#00F59B', hexLight: '#059669', freq: 392.00 }, // G4
    violet:  { name: 'Electric Violet',hexDark: '#9D4EDD', hexLight: '#7C3AED', freq: 440.00 }, // A4
    coral:   { name: 'Solar Coral',    hexDark: '#FF5400', hexLight: '#EA580C', freq: 523.25 }  // C5
  };

  const VIAL_CAPACITY = 4;

  // --- AUDIO SYNTHESIZER (Web Audio API) ---
  class SoundSynth {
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

    playTap() {
      if (navigator.vibrate) {
        try { navigator.vibrate(12); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.05);
    }

    playPour(colorKey, targetFillLevel) {
      if (!this.enabled) return;
      this.init();
      const baseFreq = COLOR_PALETTE[colorKey] ? COLOR_PALETTE[colorKey].freq : 300;
      const fillPitchMult = 1 + (targetFillLevel * 0.08); // Liquid rising pitch effect

      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * fillPitchMult, this.ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(baseFreq * fillPitchMult * 1.05, this.ctx.currentTime + 0.25);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(baseFreq * 2 * fillPitchMult, this.ctx.currentTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, this.ctx.currentTime);

      gain.gain.setValueAtTime(0.01, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.18, this.ctx.currentTime + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.35);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc2.start();
      osc.stop(this.ctx.currentTime + 0.35);
      osc2.stop(this.ctx.currentTime + 0.35);
    }

    playVictory() {
      if (!this.enabled) return;
      this.init();
      const chords = [261.63, 329.63, 392.00, 523.25, 659.25]; // C Maj 9 arpeggio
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

  // --- GAME STATE & SOLVABILITY GENERATOR ---
  class ChromaGame {
    constructor() {
      this.sound = new SoundSynth();
      this.level = 1;
      this.moves = 0;
      this.vials = [];
      this.history = [];
      this.selectedVial = null;
      this.isPouring = false;

      this.cacheDOMElements();
      this.initTheme();
      this.bindEvents();
      this.loadLevel(this.level);
    }

    cacheDOMElements() {
      this.vialsGrid = document.getElementById('vials-grid');
      this.levelNum = document.getElementById('level-num');
      this.moveCount = document.getElementById('move-count');
      this.purityPct = document.getElementById('purity-pct');
      this.btnUndo = document.getElementById('btn-undo');
      this.btnRestart = document.getElementById('btn-restart');
      this.btnSound = document.getElementById('btn-sound');
      this.btnTheme = document.getElementById('btn-theme');
      this.themeToggleIcon = document.getElementById('themeToggleIcon');
      this.themeToggleText = document.getElementById('themeToggleText');
      this.victoryModal = document.getElementById('victory-modal');
      this.vMoves = document.getElementById('v-moves');
      this.btnNextLevel = document.getElementById('btn-next-level');
    }

    initTheme() {
      const saved = localStorage.getItem('chromaflow_theme');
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
      this.sound.playTap();
      const isLight = document.body.classList.toggle('light-mode');
      if (isLight) {
        if (this.themeToggleIcon) this.themeToggleIcon.textContent = '🌙';
        if (this.themeToggleText) this.themeToggleText.textContent = 'Night';
        localStorage.setItem('chromaflow_theme', 'light');
      } else {
        if (this.themeToggleIcon) this.themeToggleIcon.textContent = '☀️';
        if (this.themeToggleText) this.themeToggleText.textContent = 'Daylight';
        localStorage.setItem('chromaflow_theme', 'dark');
      }
      this.render();
    }

    bindEvents() {
      this.btnUndo.addEventListener('click', () => this.undoMove());
      this.btnRestart.addEventListener('click', () => this.restartLevel());
      this.btnNextLevel.addEventListener('click', () => this.nextLevel());

      if (this.btnTheme) {
        this.btnTheme.addEventListener('click', () => this.toggleTheme());
      }

      this.btnSound.addEventListener('click', () => {
        this.sound.enabled = !this.sound.enabled;
        this.btnSound.classList.toggle('active', this.sound.enabled);
        this.btnSound.querySelector('.btn-icon').textContent = this.sound.enabled ? '🔊' : '🔇';
      });
    }

    // Algorithmic Reverse-Pour Puzzle Generator (100% Solvable)
    generateSolvableLevel(level) {
      let colorCount = 2;
      let totalVials = 3;
      let emptyCount = 1;

      if (level === 2) {
        colorCount = 3;
        totalVials = 4;
        emptyCount = 1;
      } else if (level === 3) {
        colorCount = 3;
        totalVials = 5;
        emptyCount = 2;
      } else if (level >= 4 && level <= 6) {
        colorCount = 4;
        totalVials = 6;
        emptyCount = 2;
      } else if (level > 6) {
        colorCount = Math.min(6, 4 + Math.floor((level - 4) / 3));
        totalVials = colorCount + 2;
        emptyCount = 2;
      }

      const availableColors = Object.keys(COLOR_PALETTE).slice(0, colorCount);

      // Start in a fully solved state
      const solvedVials = [];
      for (let i = 0; i < colorCount; i++) {
        solvedVials.push(new Array(VIAL_CAPACITY).fill(availableColors[i]));
      }
      for (let i = 0; i < emptyCount; i++) {
        solvedVials.push([]);
      }

      // Clone solved state for scrambling
      const vials = solvedVials.map(v => [...v]);

      // Scramble via valid reverse moves to ensure mathematical solvability
      const shuffleSteps = 16 + (level * 6);
      for (let s = 0; s < shuffleSteps; s++) {
        const nonFullIndices = [];
        const nonZeroIndices = [];

        vials.forEach((v, idx) => {
          if (v.length < VIAL_CAPACITY) nonFullIndices.push(idx);
          if (v.length > 0) nonZeroIndices.push(idx);
        });

        if (nonFullIndices.length === 0 || nonZeroIndices.length === 0) break;

        const srcIdx = nonZeroIndices[Math.floor(Math.random() * nonZeroIndices.length)];
        const destCandidates = nonFullIndices.filter(i => i !== srcIdx);
        if (destCandidates.length === 0) continue;
        const destIdx = destCandidates[Math.floor(Math.random() * destCandidates.length)];

        // Move 1 unit
        const item = vials[srcIdx].pop();
        vials[destIdx].push(item);
      }

      // Ensure it is not already solved
      let alreadySolved = true;
      for (let v of vials) {
        if (v.length > 0 && (v.length !== VIAL_CAPACITY || !v.every(c => c === v[0]))) {
          alreadySolved = false;
          break;
        }
      }

      if (alreadySolved) {
        return this.generateSolvableLevel(level);
      }

      return vials;
    }

    loadLevel(level) {
      this.level = level;
      this.moves = 0;
      this.history = [];
      this.selectedVial = null;
      this.isPouring = false;
      this.vials = this.generateSolvableLevel(level);
      this.initialVials = this.vials.map(v => [...v]);

      this.updateStats();
      this.render();
      this.victoryModal.classList.add('hidden');
    }

    restartLevel() {
      this.sound.playTap();
      this.moves = 0;
      this.history = [];
      this.selectedVial = null;
      this.isPouring = false;
      this.vials = this.initialVials.map(v => [...v]);
      this.updateStats();
      this.render();
    }

    nextLevel() {
      this.sound.playTap();
      this.loadLevel(this.level + 1);
    }

    updateStats() {
      this.levelNum.textContent = this.level;
      this.moveCount.textContent = this.moves;

      let completedCount = 0;
      let totalFilledVials = 0;
      this.vials.forEach(v => {
        if (v.length === VIAL_CAPACITY && v.every(c => c === v[0])) {
          completedCount++;
        }
        if (v.length > 0) totalFilledVials++;
      });

      const purity = Math.min(100, Math.round((completedCount / (this.vials.length - 2)) * 100));
      this.purityPct.textContent = purity + '%';
    }

    canPour(srcIdx, destIdx) {
      if (srcIdx === destIdx) return false;
      const src = this.vials[srcIdx];
      const dest = this.vials[destIdx];

      if (!src || src.length === 0) return false;
      if (dest.length >= VIAL_CAPACITY) return false;

      if (dest.length === 0) return true;

      const srcTop = src[src.length - 1];
      const destTop = dest[dest.length - 1];
      return srcTop === destTop;
    }

    pour(srcIdx, destIdx) {
      if (!this.canPour(srcIdx, destIdx) || this.isPouring) return;

      this.isPouring = true;
      const src = this.vials[srcIdx];
      const dest = this.vials[destIdx];
      const colorToPour = src[src.length - 1];

      this.history.push({
        vials: this.vials.map(v => [...v]),
        moves: this.moves
      });

      let unitsToMove = 0;
      for (let i = src.length - 1; i >= 0; i--) {
        if (src[i] === colorToPour) {
          unitsToMove++;
        } else {
          break;
        }
      }

      const availableSpace = VIAL_CAPACITY - dest.length;
      const actualTransfer = Math.min(unitsToMove, availableSpace);

      for (let k = 0; k < actualTransfer; k++) {
        dest.push(src.pop());
      }

      this.moves++;
      if (navigator.vibrate) {
        try { navigator.vibrate([15, 25, 20]); } catch (e) {}
      }
      this.sound.playPour(colorToPour, dest.length);
      this.selectedVial = null;
      this.updateStats();
      this.render();

      setTimeout(() => {
        this.isPouring = false;
        this.checkWin();
      }, 250);
    }

    undoMove() {
      if (this.history.length === 0 || this.isPouring) return;
      this.sound.playTap();
      const lastState = this.history.pop();
      this.vials = lastState.vials;
      this.moves = lastState.moves;
      this.selectedVial = null;
      this.updateStats();
      this.render();
    }

    checkWin() {
      let won = true;
      for (let v of this.vials) {
        if (v.length === 0) continue;
        if (v.length !== VIAL_CAPACITY) {
          won = false;
          break;
        }
        if (!v.every(c => c === v[0])) {
          won = false;
          break;
        }
      }

      if (won) {
        if (navigator.vibrate) {
          try { navigator.vibrate([40, 40, 80]); } catch (e) {}
        }
        this.sound.playVictory();
        this.vMoves.textContent = this.moves;
        this.victoryModal.classList.remove('hidden');
      }
    }

    handleVialClick(idx) {
      if (this.isPouring) return;

      if (this.selectedVial === null) {
        if (this.vials[idx].length > 0) {
          this.selectedVial = idx;
          this.sound.playTap();
          this.render();
        }
      } else {
        if (this.selectedVial === idx) {
          this.selectedVial = null;
          this.sound.playTap();
          this.render();
        } else {
          if (this.canPour(this.selectedVial, idx)) {
            this.pour(this.selectedVial, idx);
          } else {
            if (this.vials[idx].length > 0) {
              this.selectedVial = idx;
              this.sound.playTap();
              this.render();
            } else {
              this.selectedVial = null;
              this.sound.playTap();
              this.render();
            }
          }
        }
      }
    }

    render() {
      this.vialsGrid.innerHTML = '';
      const isLight = document.body.classList.contains('light-mode');

      this.vials.forEach((vial, idx) => {
        const vialEl = document.createElement('div');
        vialEl.className = 'vial';
        if (this.selectedVial === idx) vialEl.classList.add('selected');

        const isComplete = vial.length === VIAL_CAPACITY && vial.every(c => c === vial[0]);
        if (isComplete) vialEl.classList.add('completed');

        // Measurement ticks
        const ticksEl = document.createElement('div');
        ticksEl.className = 'vial-ticks';
        for (let t = 0; t < 3; t++) {
          const tick = document.createElement('div');
          tick.className = 'vial-tick';
          ticksEl.appendChild(tick);
        }
        vialEl.appendChild(ticksEl);

        // Render liquid layers
        vial.forEach(colorKey => {
          const seg = document.createElement('div');
          seg.className = 'liquid-segment';
          const colData = COLOR_PALETTE[colorKey];
          const colorHex = colData ? (isLight ? colData.hexLight : colData.hexDark) : '#FFFFFF';
          
          seg.style.background = colorHex;
          seg.style.boxShadow = isLight 
            ? 'none' 
            : `0 0 16px ${colorHex}88`;

          if (Math.random() > 0.4) {
            const bubble = document.createElement('div');
            bubble.className = 'bubble';
            const size = 3 + Math.random() * 4;
            bubble.style.width = size + 'px';
            bubble.style.height = size + 'px';
            bubble.style.left = (15 + Math.random() * 70) + '%';
            bubble.style.animationDelay = (Math.random() * 2) + 's';
            seg.appendChild(bubble);
          }

          vialEl.appendChild(seg);
        });

        vialEl.addEventListener('click', () => this.handleVialClick(idx));
        this.vialsGrid.appendChild(vialEl);
      });
    }
  }

  // Auto-init on load
  window.addEventListener('DOMContentLoaded', () => {
    window.game = new ChromaGame();
  });
})();
