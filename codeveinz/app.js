// Code Light DAW - Core Audio & UI Engine
(function() {
  // Web Audio Context setup
  let audioCtx = null;
  let masterGain = null;
  let analyser = null;
  let isPlaying = false;
  let isRecording = false;
  let currentBpm = 120;
  let playheadPos = 0; // 0 to 100%
  let animFrame = null;
  let micStream = null;
  let micNode = null;
  let micAnalyser = null;
  let isMonitoring = false;
  let activeVoices = new Map();

  // DOM Elements
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIcon = document.getElementById('themeIcon');
  const themeLabel = document.getElementById('themeLabel');
  const masterVol = document.getElementById('masterVol');
  const meterL = document.getElementById('meterL');
  const meterR = document.getElementById('meterR');
  const btnPlay = document.getElementById('btnPlay');
  const btnStop = document.getElementById('btnStop');
  const btnRewind = document.getElementById('btnRewind');
  const btnRecord = document.getElementById('btnRecord');
  const playhead = document.getElementById('playhead');
  const lcdPosition = document.getElementById('lcdPosition');
  const lcdBpm = document.getElementById('lcdBpm');
  const bpmUp = document.getElementById('bpmUp');
  const bpmDown = document.getElementById('bpmDown');
  const btnAudioInput = document.getElementById('btnAudioInput');
  const btnMidiConnect = document.getElementById('btnMidiConnect');
  const audioEngineStatus = document.getElementById('audioEngineStatus');
  const statusLabel = document.getElementById('statusLabel');
  const midiStatus = document.getElementById('midiStatus');
  const midiLabel = document.getElementById('midiLabel');
  const pianoKeyboard = document.getElementById('pianoKeyboard');
  const drumPads = document.querySelectorAll('.drum-pad');
  const dockTabs = document.querySelectorAll('.dock-tab');
  const tabPanels = document.querySelectorAll('.tab-panel');
  const scopeCanvas = document.getElementById('scopeCanvas');
  const micWaveformCanvas = document.getElementById('micWaveformCanvas');
  const btnRequestMic = document.getElementById('btnRequestMic');
  const btnScanMidi = document.getElementById('btnScanMidi');
  const toggleMonitoring = document.getElementById('toggleMonitoring');
  const diagContextState = document.getElementById('diagContextState');
  const diagSampleRate = document.getElementById('diagSampleRate');
  const diagLatency = document.getElementById('diagLatency');
  const diagVoices = document.getElementById('diagVoices');
  const midiDeviceList = document.getElementById('midiDeviceList');
  const audioDeviceSelect = document.getElementById('audioDeviceSelect');

  // --- Audio Initialization ---
  function initAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();

      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(parseFloat(masterVol.value), audioCtx.currentTime);

      // Studio FX Chain: masterGain -> EQ Low -> EQ Mid -> EQ High -> Compressor -> Reverb -> Limiter -> Analyser -> Destination
      buildStudioFxChain();

      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;

      masterLimiter.connect(analyser);
      analyser.connect(audioCtx.destination);

      updateAudioStatus(true);
      startVisualizer();
    } else if (audioCtx.state === 'suspended') {
      audioCtx.resume().then(() => updateAudioStatus(true));
    }
  }

  function updateAudioStatus(active) {
    if (active) {
      audioEngineStatus.querySelector('.status-dot').className = 'status-dot active';
      statusLabel.textContent = 'Audio: 48kHz Engine Active';
      diagContextState.textContent = audioCtx.state;
      diagSampleRate.textContent = audioCtx.sampleRate.toLocaleString() + ' Hz';
      diagLatency.textContent = (audioCtx.baseLatency ? (audioCtx.baseLatency * 1000).toFixed(1) : '< 10') + ' ms';
    }
  }

  // --- Day / Night Theme Engine ---
  themeToggleBtn.addEventListener('click', () => {
    const root = document.documentElement;
    const currentTheme = root.getAttribute('data-theme') || 'dark';
    if (currentTheme === 'dark') {
      root.setAttribute('data-theme', 'light');
      themeIcon.textContent = '🌙';
      themeLabel.textContent = 'Night Mode';
    } else {
      root.setAttribute('data-theme', 'dark');
      themeIcon.textContent = '☀️';
      themeLabel.textContent = 'Day Mode';
    }
  });

  // --- Master Volume ---
  masterVol.addEventListener('input', (e) => {
    if (masterGain && audioCtx) {
      masterGain.gain.setValueAtTime(parseFloat(e.target.value), audioCtx.currentTime);
    }
  });

  // --- Dock Tab Switching, Resizing & Logic Pro X Collapsible Tray ---
  const bottomDock = document.getElementById('bottomDock');
  const btnDockExpand = document.getElementById('btnDockExpand');
  const btnDockCollapse = document.getElementById('btnDockCollapse');
  const dockResizer = document.getElementById('dockResizer');
  const expandIcon = document.getElementById('expandIcon');
  const expandText = document.getElementById('expandText');
  const collapseIcon = document.getElementById('collapseIcon');
  const collapseText = document.getElementById('collapseText');

  let defaultDockHeight = 240;
  let savedDockHeight = 240;

  function setDockHeight(heightPx) {
    if (!bottomDock) return;
    bottomDock.style.height = heightPx + 'px';
    if (window.drawScope) requestAnimationFrame(window.drawScope);
  }

  function toggleDockCollapse(force) {
    if (!bottomDock) return;
    const isCollapsed = typeof force === 'boolean' ? force : !bottomDock.classList.contains('collapsed');
    
    if (isCollapsed) {
      if (bottomDock.classList.contains('expanded')) {
        toggleDockExpansion(false);
      }
      savedDockHeight = bottomDock.getBoundingClientRect().height || defaultDockHeight;
      bottomDock.classList.add('collapsed');
      if (collapseIcon) collapseIcon.textContent = '▸';
      if (collapseText) collapseText.textContent = 'Restore';
    } else {
      bottomDock.classList.remove('collapsed');
      bottomDock.style.height = (savedDockHeight > 50 ? savedDockHeight : defaultDockHeight) + 'px';
      if (collapseIcon) collapseIcon.textContent = '▾';
      if (collapseText) collapseText.textContent = 'Tray';
    }
    if (window.drawScope) requestAnimationFrame(window.drawScope);
  }

  function toggleDockExpansion(force) {
    if (!bottomDock) return;
    const isExpanded = typeof force === 'boolean' ? force : !bottomDock.classList.contains('expanded');
    if (isExpanded && bottomDock.classList.contains('collapsed')) {
      toggleDockCollapse(false);
    }
    bottomDock.classList.toggle('expanded', isExpanded);
    if (isExpanded) {
      bottomDock.style.height = '';
    } else {
      bottomDock.style.height = savedDockHeight + 'px';
    }
    if (expandIcon) expandIcon.textContent = isExpanded ? '⤡' : '⤢';
    if (expandText) expandText.textContent = isExpanded ? 'Minimize' : 'Expand';
    
    if (window.drawScope) requestAnimationFrame(window.drawScope);
  }

  if (btnDockExpand) {
    btnDockExpand.addEventListener('click', (e) => {
      e.stopPropagation();
      initAudio();
      toggleDockExpansion();
    });
  }

  if (btnDockCollapse) {
    btnDockCollapse.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDockCollapse();
    });
  }

  // --- Logic Pro X Drag Resizer Implementation ---
  if (dockResizer && bottomDock) {
    let startY = 0;
    let startHeight = 0;
    let isDragging = false;

    const onPointerMove = (e) => {
      if (!isDragging) return;
      const clientY = e.clientY ?? (e.touches ? e.touches[0].clientY : 0);
      const deltaY = startY - clientY;
      let newHeight = startHeight + deltaY;
      
      const minHeight = 42;
      const maxHeight = Math.floor(window.innerHeight * 0.85);
      
      if (newHeight < minHeight + 15) {
        // Snap to collapsed if pulled very low
        bottomDock.classList.add('collapsed');
        bottomDock.style.height = '42px';
        if (collapseIcon) collapseIcon.textContent = '▸';
        if (collapseText) collapseText.textContent = 'Restore';
      } else {
        bottomDock.classList.remove('collapsed');
        if (newHeight > maxHeight) newHeight = maxHeight;
        bottomDock.style.height = newHeight + 'px';
        savedDockHeight = newHeight;
        if (collapseIcon) collapseIcon.textContent = '▾';
        if (collapseText) collapseText.textContent = 'Tray';
      }
      
      if (window.drawScope) requestAnimationFrame(window.drawScope);
    };

    const onPointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      bottomDock.classList.remove('resizing');
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('touchend', onPointerUp);
    };

    dockResizer.addEventListener('mousedown', (e) => {
      if (bottomDock.classList.contains('expanded')) return;
      isDragging = true;
      startY = e.clientY;
      startHeight = bottomDock.getBoundingClientRect().height;
      bottomDock.classList.add('resizing');
      window.addEventListener('mousemove', onPointerMove);
      window.addEventListener('mouseup', onPointerUp);
      e.preventDefault();
    });

    dockResizer.addEventListener('touchstart', (e) => {
      if (bottomDock.classList.contains('expanded')) return;
      isDragging = true;
      startY = e.touches[0].clientY;
      startHeight = bottomDock.getBoundingClientRect().height;
      bottomDock.classList.add('resizing');
      window.addEventListener('touchmove', onPointerMove, { passive: true });
      window.addEventListener('touchend', onPointerUp);
    }, { passive: true });

    // Double click to toggle collapse / restore
    dockResizer.addEventListener('dblclick', () => {
      toggleDockCollapse();
    });
  }

  dockTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const wasActive = tab.classList.contains('active');
      if (bottomDock && bottomDock.classList.contains('collapsed')) {
        toggleDockCollapse(false);
      }
      dockTabs.forEach(t => t.classList.remove('active'));
      tabPanels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const targetTab = tab.getAttribute('data-tab');
      if (targetTab === 'keyboard') document.getElementById('tabKeyboard').classList.add('active');
      if (targetTab === 'drumpads') document.getElementById('tabDrumpads').classList.add('active');
      if (targetTab === 'hardware') document.getElementById('tabHardware').classList.add('active');
      if (targetTab === 'scope') document.getElementById('tabScope').classList.add('active');
      if (targetTab === 'sequencer') document.getElementById('tabSequencer').classList.add('active');
      if (targetTab === 'fx') document.getElementById('tabFx').classList.add('active');

      // Double-tapping active tab in mobile toggles expansion like Logic Pro drawer
      if (wasActive && window.innerWidth <= 768) {
        toggleDockExpansion();
      }
    });
  });

  // --- Piano Roll & Synthesizer Engine ---
  const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const baseFreqs = {
    'C3': 130.81, 'C#3': 138.59, 'D3': 146.83, 'D#3': 155.56, 'E3': 164.81, 'F3': 174.61,
    'F#3': 185.00, 'G3': 196.00, 'G#3': 207.65, 'A3': 220.00, 'A#3': 233.08, 'B3': 246.94,
    'C4': 261.63, 'C#4': 277.18, 'D4': 293.66, 'D#4': 311.13, 'E4': 329.63, 'F4': 349.23,
    'F#4': 369.99, 'G4': 392.00, 'G#4': 415.30, 'A4': 440.00, 'A#4': 466.16, 'B4': 493.88,
    'C5': 523.25
  };

  function buildKeyboard() {
    pianoKeyboard.innerHTML = '';
    const notes = Object.keys(baseFreqs);
    let whiteIndex = 0;
    const totalWhiteKeys = notes.filter(n => !n.includes('#')).length;

    notes.forEach((note) => {
      const isBlack = note.includes('#');
      const key = document.createElement('div');
      key.className = 'piano-key ' + (isBlack ? 'black' : 'white');
      key.dataset.note = note;
      key.dataset.freq = baseFreqs[note];

      if (!isBlack) {
        key.textContent = note;
        whiteIndex++;
      } else {
        // Position black key proportionally
        const leftPercent = ((whiteIndex - 0.3) / totalWhiteKeys) * 100;
        key.style.left = leftPercent + '%';
      }

      // Event handlers
      key.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        initAudio();
        triggerSynthNote(note, baseFreqs[note]);
        key.classList.add('pressed');
      });

      const releaseKey = () => {
        releaseSynthNote(note);
        key.classList.remove('pressed');
      };
      key.addEventListener('pointerup', releaseKey);
      key.addEventListener('pointerleave', releaseKey);

      pianoKeyboard.appendChild(key);
    });
  }

  function triggerSynthNote(id, freq) {
    if (!audioCtx) return;
    releaseSynthNote(id);

    const osc = audioCtx.createOscillator();
    const noteGain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    const preset = document.getElementById('synthPreset').value;
    const now = audioCtx.currentTime;

    if (preset === 'sawLead') {
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2500, now);
      filter.frequency.exponentialRampToValueAtTime(800, now + 0.4);
      noteGain.gain.setValueAtTime(0, now);
      noteGain.gain.linearRampToValueAtTime(0.3, now + 0.02);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    } else if (preset === 'warmPad') {
      osc.type = 'sine';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, now);
      noteGain.gain.setValueAtTime(0, now);
      noteGain.gain.linearRampToValueAtTime(0.25, now + 0.15);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
    } else if (preset === 'subBass') {
      osc.type = 'square';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(90, now + 0.5);
      noteGain.gain.setValueAtTime(0, now);
      noteGain.gain.linearRampToValueAtTime(0.35, now + 0.01);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    } else { // bell
      osc.type = 'triangle';
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(300, now);
      noteGain.gain.setValueAtTime(0.4, now);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    }

    osc.frequency.setValueAtTime(freq, now);
    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(masterGain);

    osc.start(now);
    activeVoices.set(id, { osc, noteGain });
    diagVoices.textContent = activeVoices.size + ' voices';
  }

  function releaseSynthNote(id) {
    if (activeVoices.has(id)) {
      const { osc, noteGain } = activeVoices.get(id);
      const now = audioCtx ? audioCtx.currentTime : 0;
      try {
        noteGain.gain.linearRampToValueAtTime(0.0001, now + 0.08);
        osc.stop(now + 0.1);
      } catch(e) {}
      activeVoices.delete(id);
      diagVoices.textContent = activeVoices.size + ' voices';
    }
  }

  // --- Drum Synthesizer Engine ---
  drumPads.forEach(pad => {
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      initAudio();
      const drumType = pad.getAttribute('data-drum');
      triggerDrum(drumType);
      pad.classList.add('hit');
      setTimeout(() => pad.classList.remove('hit'), 100);
    });
  });

  function triggerDrum(type) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    if (type === 'kick') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      gain.gain.setValueAtTime(1.0, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'snare') {
      // Noise + Tone
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, now);
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.15);

      // Noise burst
      const bufferSize = audioCtx.sampleRate * 0.2;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      const noiseFilter = audioCtx.createBiquadFilter();
      noiseFilter.type = 'highpass';
      noiseFilter.frequency.setValueAtTime(1000, now);
      const noiseGain = audioCtx.createGain();
      noiseGain.gain.setValueAtTime(0.5, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(masterGain);
      noise.start(now);
    } else if (type === 'closedHat') {
      const bufferSize = audioCtx.sampleRate * 0.05;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(7000, now);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      noise.start(now);
    } else if (type === 'clap') {
      const bufferSize = audioCtx.sampleRate * 0.25;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, now);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      noise.start(now);
    } else { // sub / perc
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(65, now);
      osc.frequency.exponentialRampToValueAtTime(25, now + 0.5);
      gain.gain.setValueAtTime(0.8, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.6);
    }
  }

  // --- Transport & Timeline Playback ---
  btnPlay.addEventListener('click', () => {
    initAudio();
    isPlaying = !isPlaying;
    if (isPlaying) {
      btnPlay.classList.add('playing');
      btnPlay.textContent = '⏸';
      startTransportLoop();
    } else {
      btnPlay.classList.remove('playing');
      btnPlay.textContent = '▶';
    }
  });

  btnStop.addEventListener('click', () => {
    isPlaying = false;
    btnPlay.classList.remove('playing');
    btnPlay.textContent = '▶';
    playheadPos = 0;
    playhead.style.left = '0%';
    lcdPosition.textContent = '001.1.1';
  });

  btnRewind.addEventListener('click', () => {
    playheadPos = 0;
    playhead.style.left = '0%';
    lcdPosition.textContent = '001.1.1';
  });

  btnRecord.addEventListener('click', () => {
    initAudio();
    isRecording = !isRecording;