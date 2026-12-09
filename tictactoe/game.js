/* =========================================================
   TICTACTOE — NEON MATRIX CORE ENGINE & PROCEDURAL AUDIO
   SOP-07 Clean-Room Classic 3x3, 4x4, & Ultimate 9-Grid
   ========================================================= */

(function () {
  'use strict';

  // --- AUDIO SYNTH (Web Audio API) ---
  class MatrixSoundSynth {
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

    playMove(player) {
      if (navigator.vibrate) {
        try { navigator.vibrate(12); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      if (player === 'X') {
        // Crisp high-tech saw wave
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.06);
        gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      } else {
        // Resonant low-tech triangle wave
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(330, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(220, this.ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.16, this.ctx.currentTime);
      }

      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    }

    playVictory() {
      if (navigator.vibrate) {
        try { navigator.vibrate([30, 40, 80]); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      const chords = [523.25, 659.25, 783.99, 1046.50]; // C5 Major chord
      chords.forEach((freq, idx) => {
        setTimeout(() => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
          gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start();
          osc.stop(this.ctx.currentTime + 0.4);
        }, idx * 70);
      });
    }
  }

  // --- GAME CONTROLLER ---
  class NeonGridGame {
    constructor() {
      this.sound = new MatrixSoundSynth();
      this.mode = '3x3'; // '3x3', '4x4', 'ultimate'
      this.vsAI = true;
      this.turn = 'X';
      this.scores = { X: 0, O: 0 };
      this.board = [];
      this.ultimateActiveBoard = -1; // -1 means any mini-board is allowed
      this.isOver = false;

      this.cacheDOMElements();
      this.bindEvents();
      this.initBoard();
    }

    cacheDOMElements() {
      this.gridContainer = document.getElementById('grid-container');
      this.btnOpp = document.getElementById('btn-toggle-opp');
      this.scoreVal = document.getElementById('score-val');
      this.turnVal = document.getElementById('turn-val');
      this.btnRestart = document.getElementById('btn-restart');
      this.btnSound = document.getElementById('btn-sound');
      this.modeBtns = document.querySelectorAll('.mode-btn');
      this.resultModal = document.getElementById('result-modal');
      this.resultTitle = document.getElementById('result-title');
      this.resultSub = document.getElementById('result-sub');
      this.btnNextRound = document.getElementById('btn-next-round');
    }

    bindEvents() {
      this.btnRestart.addEventListener('click', () => this.initBoard());
      this.btnNextRound.addEventListener('click', () => {
        this.resultModal.classList.add('hidden');
        this.initBoard();
      });

      this.btnOpp.addEventListener('click', () => {
        this.vsAI = !this.vsAI;
        this.btnOpp.textContent = this.vsAI ? '🤖 SMART AI' : '👥 2-PLAYER';
        this.initBoard();
      });

      this.modeBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
          this.modeBtns.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.mode = btn.dataset.mode;
          this.initBoard();
        });
      });

      this.btnSound.addEventListener('click', () => {
        this.sound.enabled = !this.sound.enabled;
        this.btnSound.classList.toggle('active', this.sound.enabled);
        this.btnSound.querySelector('.btn-icon').textContent = this.sound.enabled ? '🔊' : '🔇';
      });
    }

    initBoard() {
      this.turn = 'X';
      this.isOver = false;
      this.updateStats();
      this.resultModal.classList.add('hidden');
      this.gridContainer.className = 'grid-container mode-' + this.mode;

      if (this.mode === '3x3') {
        this.board = Array(9).fill(null);
        this.renderClassic(3);
      } else if (this.mode === '4x4') {
        this.board = Array(16).fill(null);
        this.renderClassic(4);
      } else if (this.mode === 'ultimate') {
        this.board = Array(9).fill(null).map(() => ({
          cells: Array(9).fill(null),
          winner: null
        }));
        this.ultimateActiveBoard = -1;
        this.renderUltimate();
      }
    }

    updateStats() {
      this.scoreVal.textContent = `${this.scores.X} : ${this.scores.O}`;
      this.turnVal.textContent = this.turn;
      this.turnVal.className = 'stat-val turn-indicator ' + this.turn.toLowerCase();
    }

    // Classic 3x3 / 4x4 Render & Logic
    renderClassic(size) {
      this.gridContainer.innerHTML = '';
      this.board.forEach((val, idx) => {
        const cell = document.createElement('div');
        cell.className = 'cell';
        if (val) {
          cell.classList.add(val.toLowerCase());
          cell.textContent = val;
        }
        cell.addEventListener('click', () => this.handleClassicClick(idx, size));
        this.gridContainer.appendChild(cell);
      });
    }

    handleClassicClick(idx, size) {
      if (this.isOver || this.board[idx] !== null) return;

      this.board[idx] = this.turn;
      this.sound.playMove(this.turn);
      this.renderClassic(size);

      const winCombo = this.checkWin(this.board, size);
      if (winCombo) {
        this.handleWin(this.turn, winCombo);
        return;
      }

      if (this.board.every(c => c !== null)) {
        this.handleDraw();
        return;
      }

      this.turn = this.turn === 'X' ? 'O' : 'X';
      this.updateStats();

      if (this.vsAI && this.turn === 'O' && !this.isOver) {
        setTimeout(() => this.makeAIMove(size), 300);
      }
    }

    makeAIMove(size) {
      const emptyIndices = this.board.map((v, i) => v === null ? i : null).filter(v => v !== null);
      if (emptyIndices.length === 0) return;

      // Smart AI: 1. Win if possible; 2. Block opponent; 3. Center; 4. Random
      let move = null;

      // Check winning move
      for (let idx of emptyIndices) {
        this.board[idx] = 'O';
        if (this.checkWin(this.board, size)) { move = idx; this.board[idx] = null; break; }
        this.board[idx] = null;
      }

      // Check blocking move
      if (move === null) {
        for (let idx of emptyIndices) {
          this.board[idx] = 'X';
          if (this.checkWin(this.board, size)) { move = idx; this.board[idx] = null; break; }
          this.board[idx] = null;
        }
      }

      // Pick center if open
      if (move === null && size === 3 && this.board[4] === null) {
        move = 4;
      }

      // Pick random
      if (move === null) {
        move = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
      }

      this.board[move] = 'O';
      this.sound.playMove('O');
      this.renderClassic(size);

      const winCombo = this.checkWin(this.board, size);
      if (winCombo) {
        this.handleWin('O', winCombo);
        return;
      }

      if (this.board.every(c => c !== null)) {
        this.handleDraw();
        return;
      }

      this.turn = 'X';
      this.updateStats();
    }

    checkWin(board, size) {
      const lines = [];

      if (size === 3) {
        lines.push([0,1,2],[3,4,5],[6,7,8]); // rows
        lines.push([0,3,6],[1,4,7],[2,5,8]); // cols
        lines.push([0,4,8],[2,4,6]);         // diags
      } else if (size === 4) {
        lines.push([0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15]);
        lines.push([0,4,8,12],[1,5,9,13],[2,6,10,14],[3,7,11,15]);
        lines.push([0,5,10,15],[3,6,9,12]);
      }

      for (let line of lines) {
        const first = board[line[0]];
        if (first && line.every(idx => board[idx] === first)) {
          return line;
        }
      }
      return null;
    }

    // Ultimate 9-Grid (Meta Tic Tac Toe)
    renderUltimate() {
      this.gridContainer.innerHTML = '';
      this.board.forEach((mini, boardIdx) => {
        const miniEl = document.createElement('div');
        miniEl.className = 'mini-board';
        const isTarget = (this.ultimateActiveBoard === -1 || this.ultimateActiveBoard === boardIdx) && !mini.winner;
        if (isTarget) miniEl.classList.add('active');

        mini.cells.forEach((cellVal, cellIdx) => {
          const cell = document.createElement('div');
          cell.className = 'mini-cell';
          if (cellVal) {
            cell.classList.add(cellVal.toLowerCase());
            cell.textContent = cellVal;
          }
          cell.addEventListener('click', () => this.handleUltimateClick(boardIdx, cellIdx));
          miniEl.appendChild(cell);
        });

        if (mini.winner) {
          const overlay = document.createElement('div');
          overlay.className = 'mini-board-overlay ' + mini.winner.toLowerCase();
          overlay.textContent = mini.winner;
          miniEl.appendChild(overlay);
        }

        this.gridContainer.appendChild(miniEl);
      });
    }

    handleUltimateClick(boardIdx, cellIdx) {
      if (this.isOver) return;
      const targetBoard = this.board[boardIdx];
      if (targetBoard.winner || targetBoard.cells[cellIdx] !== null) return;

      // Check if board is active
      if (this.ultimateActiveBoard !== -1 && this.ultimateActiveBoard !== boardIdx) return;

      targetBoard.cells[cellIdx] = this.turn;
      this.sound.playMove(this.turn);

      // Check mini board win
      const miniWin = this.checkWin(targetBoard.cells, 3);
      if (miniWin) {
        targetBoard.winner = this.turn;
      }

      // Check macro board win
      const macroBoard = this.board.map(b => b.winner);
      const macroWin = this.checkWin(macroBoard, 3);
      if (macroWin) {
        this.handleWin(this.turn, null);
        this.renderUltimate();
        return;
      }

      // Next active board is cellIdx unless that board is already won/full
      const nextBoard = this.board[cellIdx];
      if (nextBoard.winner || nextBoard.cells.every(c => c !== null)) {
        this.ultimateActiveBoard = -1; // Any board
      } else {
        this.ultimateActiveBoard = cellIdx;
      }

      this.turn = this.turn === 'X' ? 'O' : 'X';
      this.updateStats();
      this.renderUltimate();
    }

    handleWin(winner, combo) {
      this.isOver = true;
      this.scores[winner]++;
      this.sound.playVictory();
      this.updateStats();

      if (combo) {
        const cells = this.gridContainer.querySelectorAll('.cell');
        combo.forEach(idx => {
          if (cells[idx]) cells[idx].classList.add('win');
        });
      }

      setTimeout(() => {
        this.resultTitle.textContent = `PLAYER ${winner} WINS`;
        this.resultSub.textContent = `Master of the ${this.mode.toUpperCase()} Matrix!`;
        this.resultModal.classList.remove('hidden');
      }, 500);
    }

    handleDraw() {
      this.isOver = true;
      setTimeout(() => {
        this.resultTitle.textContent = 'MATRIX STALEMATE';
        this.resultSub.textContent = 'Both combatants balanced. Play again!';
        this.resultModal.classList.remove('hidden');
      }, 300);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.game = new NeonGridGame();
  });
})();
