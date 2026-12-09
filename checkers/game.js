/* =========================================================
   CHECKERS — OBSIDIAN STUDIO CORE ENGINE & AUDIO SYNTH
   SOP-07 Clean-Room American Checkers & Tactile Harmonics
   ========================================================= */

(function () {
  'use strict';

  // --- AUDIO SYNTHESIZER (Web Audio API) ---
  class CheckersSoundSynth {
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

    playMove() {
      if (navigator.vibrate) {
        try { navigator.vibrate(14); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      // Ceramic piece clack
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, this.ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.05);
    }

    playCapture() {
      if (navigator.vibrate) {
        try { navigator.vibrate([20, 30, 25]); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      // Double clack + chime
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, this.ctx.currentTime + 0.12);

      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.12);
    }

    playKing() {
      if (navigator.vibrate) {
        try { navigator.vibrate([30, 40, 60]); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      // Crown royal chord
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + (idx * 0.04));
        gain.gain.setValueAtTime(0.14, this.ctx.currentTime + (idx * 0.04));
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(this.ctx.currentTime + (idx * 0.04));
        osc.stop(this.ctx.currentTime + 0.4);
      });
    }

    playVictory() {
      if (navigator.vibrate) {
        try { navigator.vibrate([40, 50, 100]); } catch (e) {}
      }
      if (!this.enabled) return;
      this.init();

      const chords = [392.00, 523.25, 659.25, 783.99, 1046.50];
      chords.forEach((freq, idx) => {
        setTimeout(() => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
          gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start();
          osc.stop(this.ctx.currentTime + 0.5);
        }, idx * 80);
      });
    }
  }

  // --- GAME CONTROLLER ---
  class CheckersGame {
    constructor() {
      this.sound = new CheckersSoundSynth();
      this.board = Array(8).fill(null).map(() => Array(8).fill(null));
      this.turn = 'red'; // 'red' (bottom, moves up), 'white' (top, moves down)
      this.vsAI = true;
      this.selectedPiece = null; // { r, c }
      this.validMoves = [];      // array of { r, c, jumped: [{r, c}] }
      this.history = [];
      this.isOver = false;

      this.cacheDOMElements();
      this.bindEvents();
      this.initBoard();
    }

    cacheDOMElements() {
      this.boardEl = document.getElementById('checkers-board');
      this.btnOpp = document.getElementById('btn-toggle-opp');
      this.pieceCount = document.getElementById('piece-count');
      this.turnVal = document.getElementById('turn-val');
      this.btnUndo = document.getElementById('btn-undo');
      this.btnRestart = document.getElementById('btn-restart');
      this.btnSound = document.getElementById('btn-sound');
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

      this.btnUndo.addEventListener('click', () => this.undoMove());

      this.btnOpp.addEventListener('click', () => {
        this.vsAI = !this.vsAI;
        this.btnOpp.textContent = this.vsAI ? '🤖 SMART AI' : '👥 2-PLAYER';
        this.initBoard();
      });

      this.btnSound.addEventListener('click', () => {
        this.sound.enabled = !this.sound.enabled;
        this.btnSound.classList.toggle('active', this.sound.enabled);
        this.btnSound.querySelector('.btn-icon').textContent = this.sound.enabled ? '🔊' : '🔇';
      });
    }

    initBoard() {
      this.turn = 'red';
      this.selectedPiece = null;
      this.validMoves = [];
      this.history = [];
      this.isOver = false;
      this.resultModal.classList.add('hidden');

      // Initialize 8x8 standard checkers board
      // Rows 0-2: white; Rows 5-7: red; playable on dark squares where (r + c) % 2 === 1
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 === 1) {
            if (r < 3) this.board[r][c] = { player: 'white', isKing: false };
            else if (r > 4) this.board[r][c] = { player: 'red', isKing: false };
            else this.board[r][c] = null;
          } else {
            this.board[r][c] = null;
          }
        }
      }

      this.updateStats();
      this.render();
    }

    updateStats() {
      let redCount = 0;
      let whiteCount = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p) {
            if (p.player === 'red') redCount++;
            else whiteCount++;
          }
        }
      }

      this.pieceCount.textContent = `${redCount} : ${whiteCount}`;
      this.turnVal.textContent = this.turn.toUpperCase();
      this.turnVal.className = 'stat-val turn-indicator ' + this.turn;
    }

    getMoves(r, c) {
      const piece = this.board[r][c];
      if (!piece) return [];

      const moves = [];
      const directions = [];

      // Red moves up (-1), White moves down (+1); Kings move both
      if (piece.player === 'red' || piece.isKing) {
        directions.push([-1, -1], [-1, 1]);
      }
      if (piece.player === 'white' || piece.isKing) {
        directions.push([1, -1], [1, 1]);
      }

      // Check standard step moves
      for (let [dr, dc] of directions) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && this.board[nr][nc] === null) {
          moves.push({ r: nr, c: nc, isJump: false });
        }
      }

      // Check jump captures
      for (let [dr, dc] of directions) {
        const midR = r + dr;
        const midC = c + dc;
        const jumpR = r + (dr * 2);
        const jumpC = c + (dc * 2);

        if (jumpR >= 0 && jumpR < 8 && jumpC >= 0 && jumpC < 8) {
          const midPiece = this.board[midR][midC];
          if (midPiece && midPiece.player !== piece.player && this.board[jumpR][jumpC] === null) {
            moves.push({ r: jumpR, c: jumpC, isJump: true, captured: { r: midR, c: midC } });
          }
        }
      }

      // If any jump moves exist, mandatory jump rule prioritizes jumps
      const jumps = moves.filter(m => m.isJump);
      return jumps.length > 0 ? jumps : moves;
    }

    getAllMovesForPlayer(player) {
      const allMoves = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.player === player) {
            const moves = this.getMoves(r, c);
            if (moves.length > 0) {
              allMoves.push({ from: { r, c }, moves });
            }
          }
        }
      }
      return allMoves;
    }

    handleSquareClick(r, c) {
      if (this.isOver) return;

      const piece = this.board[r][c];

      // If clicking own piece, select it and compute valid moves
      if (piece && piece.player === this.turn) {
        this.selectedPiece = { r, c };
        this.validMoves = this.getMoves(r, c);
        this.render();
        return;
      }

      // If clicking a highlighted destination square, execute move
      if (this.selectedPiece) {
        const targetMove = this.validMoves.find(m => m.r === r && m.c === c);
        if (targetMove) {
          this.executeMove(this.selectedPiece, targetMove);
        } else {
          this.selectedPiece = null;
          this.validMoves = [];
          this.render();
        }
      }
    }

    executeMove(from, toMove) {
      // Save state for undo
      this.history.push({
        board: JSON.parse(JSON.stringify(this.board)),
        turn: this.turn
      });

      const movingPiece = this.board[from.r][from.c];
      this.board[from.r][from.c] = null;
      this.board[toMove.r][toMove.c] = movingPiece;

      // Handle capture
      let wasCapture = false;
      if (toMove.isJump) {
        this.board[toMove.captured.r][toMove.captured.c] = null;
        wasCapture = true;
        this.sound.playCapture();
      } else {
        this.sound.playMove();
      }

      // Handle kinging (Red reaching row 0, White reaching row 7)
      let wasKinged = false;
      if (!movingPiece.isKing) {
        if (movingPiece.player === 'red' && toMove.r === 0) {
          movingPiece.isKing = true;
          wasKinged = true;
          this.sound.playKing();
        } else if (movingPiece.player === 'white' && toMove.r === 7) {
          movingPiece.isKing = true;
          wasKinged = true;
          this.sound.playKing();
        }
      }

      // Multi-jump check: if jumped and has another jump with the same piece, continue turn
      if (toMove.isJump && !wasKinged) {
        const extraJumps = this.getMoves(toMove.r, toMove.c).filter(m => m.isJump);
        if (extraJumps.length > 0) {
          this.selectedPiece = { r: toMove.r, c: toMove.c };
          this.validMoves = extraJumps;
          this.updateStats();
          this.render();
          return;
        }
      }

      this.selectedPiece = null;
      this.validMoves = [];
      this.turn = this.turn === 'red' ? 'white' : 'red';
      this.updateStats();
      this.render();

      this.checkEndCondition();

      // Trigger AI turn if applicable
      if (this.vsAI && this.turn === 'white' && !this.isOver) {
        setTimeout(() => this.makeAIMove(), 350);
      }
    }

    makeAIMove() {
      const allMoves = this.getAllMovesForPlayer('white');
      if (allMoves.length === 0) {
        this.handleWin('red');
        return;
      }

      // Prioritize jumps
      const jumpOptions = [];
      for (let opt of allMoves) {
        const jumps = opt.moves.filter(m => m.isJump);
        if (jumps.length > 0) {
          jumpOptions.push({ from: opt.from, moves: jumps });
        }
      }

      const activeList = jumpOptions.length > 0 ? jumpOptions : allMoves;
      const chosenFrom = activeList[Math.floor(Math.random() * activeList.length)];
      const chosenMove = chosenFrom.moves[Math.floor(Math.random() * chosenFrom.moves.length)];

      this.executeMove(chosenFrom.from, chosenMove);
    }

    checkEndCondition() {
      const moves = this.getAllMovesForPlayer(this.turn);
      if (moves.length === 0) {
        const winner = this.turn === 'red' ? 'white' : 'red';
        this.handleWin(winner);
      }
    }

    handleWin(winner) {
      this.isOver = true;
      this.sound.playVictory();
      this.resultTitle.textContent = `${winner.toUpperCase()} VICTORIOUS`;
      this.resultSub.textContent = `${winner.toUpperCase()} claims complete board supremacy.`;
      this.resultModal.classList.remove('hidden');
    }

    undoMove() {
      if (this.history.length === 0) return;
      this.sound.playMove();

      // In vsAI mode, pop twice to revert AI move + player move
      if (this.vsAI && this.history.length >= 2) {
        this.history.pop();
        const prev = this.history.pop();
        this.board = prev.board;
        this.turn = prev.turn;
      } else {
        const prev = this.history.pop();
        this.board = prev.board;
        this.turn = prev.turn;
      }

      this.selectedPiece = null;
      this.validMoves = [];
      this.isOver = false;
      this.resultModal.classList.add('hidden');
      this.updateStats();
      this.render();
    }

    render() {
      this.boardEl.innerHTML = '';

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = document.createElement('div');
          sq.className = 'square ' + ((r + c) % 2 === 1 ? 'dark' : 'light');

          const isHighlight = this.validMoves.some(m => m.r === r && m.c === c);
          if (isHighlight) sq.classList.add('highlight');

          const piece = this.board[r][c];
          if (piece) {
            const pEl = document.createElement('div');
            pEl.className = `piece ${piece.player}`;
            if (piece.isKing) pEl.classList.add('king');
            if (this.selectedPiece && this.selectedPiece.r === r && this.selectedPiece.c === c) {
              pEl.classList.add('selected');
            }
            sq.appendChild(pEl);
          }

          sq.addEventListener('click', () => this.handleSquareClick(r, c));
          this.boardEl.appendChild(sq);
        }
      }
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.game = new CheckersGame();
  });
})();
