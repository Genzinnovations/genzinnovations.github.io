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

  // --- Arranger Clips Drag & Drop Repositioning ---
  const trackLanesContainer = document.getElementById('trackLanes');
  if (trackLanesContainer) {
    const clips = trackLanesContainer.querySelectorAll('.clip');

    clips.forEach(clip => {
      let isDraggingClip = false;
      let startX = 0;
      let startLeftPx = 0;
      let laneWidth = 1;

      const onClipPointerMove = (e) => {
        if (!isDraggingClip) return;
        const clientX = e.clientX ?? (e.touches ? e.touches[0].clientX : 0);
        const deltaX = clientX - startX;
        let newLeftPx = startLeftPx + deltaX;

        // Clip bounds within lane
        const clipWidth = clip.getBoundingClientRect().width;
        const maxLeft = Math.max(0, laneWidth - clipWidth);
        newLeftPx = Math.max(0, Math.min(newLeftPx, maxLeft));

        // Snap to grid (16th note / approx 2.5% step)
        const snapStep = laneWidth * 0.025;
        if (snapStep > 0) {
          newLeftPx = Math.round(newLeftPx / snapStep) * snapStep;
        }

        const leftPercent = Math.max(0, Math.min(100, (newLeftPx / laneWidth) * 100));
        clip.style.left = `${leftPercent.toFixed(2)}%`;
      };

      const onClipPointerUp = () => {
        if (!isDraggingClip) return;
        isDraggingClip = false;
        clip.classList.remove('dragging');
        window.removeEventListener('mousemove', onClipPointerMove);
        window.removeEventListener('mouseup', onClipPointerUp);
        window.removeEventListener('touchmove', onClipPointerMove);
        window.removeEventListener('touchend', onClipPointerUp);
      };

      const startClipDrag = (clientX) => {
        isDraggingClip = true;
        startX = clientX;
        const lane = clip.closest('.track-lane') || trackLanesContainer;
        laneWidth = lane.getBoundingClientRect().width || 1;
        startLeftPx = clip.offsetLeft;
        clip.classList.add('dragging');

        window.addEventListener('mousemove', onClipPointerMove);
        window.addEventListener('mouseup', onClipPointerUp);
        window.addEventListener('touchmove', onClipPointerMove, { passive: true });
        window.addEventListener('touchend', onClipPointerUp);
      };

      clip.addEventListener('mousedown', (e) => {
        // Prevent drag when clicking buttons/inputs inside clip
        if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return;
        startClipDrag(e.clientX);
        e.preventDefault();
      });

      clip.addEventListener('touchstart', (e) => {
        if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return;
        if (e.touches && e.touches.length > 0) {
          startClipDrag(e.touches[0].clientX);
        }
      }, { passive: true });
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
    if (isRecording) {
      btnRecord.classList.add('recording');
      if (!isPlaying) btnPlay.click();
    } else {
      btnRecord.classList.remove('recording');
    }
  });

  function startTransportLoop() {
    let lastTime = performance.now();
    let tickCount = 0;

    function loop(currentTime) {
      if (!isPlaying) return;
      const delta = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      // 8 bars = 100% of arrangement timeline
      // Seconds per 8 bars = (60 / BPM) * 4 beats * 8 bars
      const loopDuration = (60 / currentBpm) * 32;
      playheadPos = (playheadPos + (delta / loopDuration) * 100) % 100;
      playhead.style.left = playheadPos + '%';

      // Update LCD bar.beat.div
      const totalBeats = (playheadPos / 100) * 32;
      const bar = Math.floor(totalBeats / 4) + 1;
      const beat = Math.floor(totalBeats % 4) + 1;
      const div = Math.floor((totalBeats * 4) % 4) + 1;
      lcdPosition.textContent = String(bar).padStart(3, '0') + '.' + beat + '.' + div;

      // Metronome Click on every beat
      const currentQuarterBeat = Math.floor(totalBeats);
      if (currentQuarterBeat !== tickCount) {
        tickCount = currentQuarterBeat;
        if (document.getElementById('btnMetronome').classList.contains('active')) {
          playMetronomeClick(beat === 1);
        }
      }

      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  function playMetronomeClick(accent) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    osc.frequency.setValueAtTime(accent ? 1600 : 800, now);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  bpmUp.addEventListener('click', () => {
    currentBpm = Math.min(240, currentBpm + 1);
    lcdBpm.textContent = currentBpm;
  });

  bpmDown.addEventListener('click', () => {
    currentBpm = Math.max(40, currentBpm - 1);
    lcdBpm.textContent = currentBpm;
  });

  // --- External Microphone & Audio Input ---
  async function setupMicrophone() {
    initAudio();
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        micStream = stream;
        micNode = audioCtx.createMediaStreamSource(stream);

        micAnalyser = audioCtx.createAnalyser();
        micAnalyser.fftSize = 64;
        micNode.connect(micAnalyser);

        btnAudioInput.classList.add('active');
        document.getElementById('micBtnText').textContent = 'Mic: Connected';
        document.getElementById('btnRequestMic').textContent = 'Mic Active (Authorized)';
        document.getElementById('btnRequestMic').style.background = '#22c55e';

        startMicWaveform();

        // Enumerate audio inputs
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter(d => d.kind === 'audioinput');
        if (audioInputs.length > 0) {
          audioDeviceSelect.innerHTML = '';
          audioInputs.forEach((dev, idx) => {
            const opt = document.createElement('option');
            opt.value = dev.deviceId;
            opt.textContent = dev.label || ('External Audio In ' + (idx + 1));
            audioDeviceSelect.appendChild(opt);
          });
        }
      }
    } catch(err) {
      console.warn('Microphone access note:', err.message);
      document.getElementById('micBtnText').textContent = 'Mic: Simulation Active';
      btnAudioInput.classList.add('active');
      simulateMicWaveform();
    }
  }

  btnAudioInput.addEventListener('click', setupMicrophone);
  btnRequestMic.addEventListener('click', setupMicrophone);

  toggleMonitoring.addEventListener('click', () => {
    isMonitoring = !isMonitoring;
    if (isMonitoring) {
      toggleMonitoring.textContent = 'Monitor: ON (Active)';
      toggleMonitoring.style.borderColor = '#00f2fe';
      if (micNode && audioCtx) micNode.connect(masterGain);
    } else {
      toggleMonitoring.textContent = 'Monitor: OFF';
      toggleMonitoring.style.borderColor = '';
      if (micNode && audioCtx) {
        try { micNode.disconnect(masterGain); } catch(e){}
      }
    }
  });

  function startMicWaveform() {
    const canvas = micWaveformCanvas;
    const ctx = canvas.getContext('2d');
    const buffer = new Uint8Array(micAnalyser.frequencyBinCount);

    function draw() {
      requestAnimationFrame(draw);
      micAnalyser.getByteTimeDomainData(buffer);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();

      const sliceWidth = canvas.width / buffer.length;
      let x = 0;
      for (let i = 0; i < buffer.length; i++) {
        const v = buffer[i] / 128.0;
        const y = (v * canvas.height) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.stroke();
    }
    draw();
  }

  function simulateMicWaveform() {
    const canvas = micWaveformCanvas;
    const ctx = canvas.getContext('2d');
    let phase = 0;
    function draw() {
      requestAnimationFrame(draw);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      phase += 0.05;
      for (let x = 0; x < canvas.width; x += 4) {
        const y = (canvas.height / 2) + Math.sin((x * 0.1) + phase) * 8 * Math.random();
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    draw();
  }

  // --- External MIDI Controller Detection ---
  function scanMidiDevices() {
    initAudio();
    if (navigator.requestMIDIAccess) {
      navigator.requestMIDIAccess().then(onMidiSuccess, onMidiFailure);
    } else {
      midiLabel.textContent = 'MIDI: Web MIDI unsupported';
      midiDeviceList.innerHTML = '<span class="device-item">Web MIDI API not supported in this browser.</span>';
    }
  }

  function onMidiSuccess(midiAccess) {
    const inputs = midiAccess.inputs.values();
    let count = 0;
    midiDeviceList.innerHTML = '';

    for (let input of inputs) {
      count++;
      const item = document.createElement('div');
      item.className = 'device-item';
      item.innerHTML = '<strong>' + input.name + '</strong> (' + (input.manufacturer || 'Generic') + ') [State: ' + input.state + ']';
      midiDeviceList.appendChild(item);

      // Listen for MIDI notes
      input.onmidimessage = handleMidiMessage;
    }

    if (count > 0) {
      midiStatus.querySelector('.status-dot').className = 'status-dot midi-active';
      midiLabel.textContent = 'MIDI: ' + count + ' Connected';
    } else {
      midiLabel.textContent = 'MIDI: 0 Devices (Ready)';
      midiDeviceList.innerHTML = '<span class="device-item empty">No physical MIDI devices attached. Plug in any USB/Bluetooth MIDI keyboard.</span>';
    }

    midiAccess.onstatechange = (e) => {
      scanMidiDevices();
    };
  }

  function onMidiFailure() {
    midiLabel.textContent = 'MIDI: Access Denied';
    midiDeviceList.innerHTML = '<span class="device-item">MIDI access was denied or unavailable.</span>';
  }

  function handleMidiMessage(msg) {
    const [status, noteNumber, velocity] = msg.data;
    const command = status >> 4;
    // Note On = 9, Note Off = 8
    if (command === 9 && velocity > 0) {
      // Trigger synth note
      const freq = 440 * Math.pow(2, (noteNumber - 69) / 12);
      triggerSynthNote('midi_' + noteNumber, freq);
    } else if (command === 8 || (command === 9 && velocity === 0)) {
      releaseSynthNote('midi_' + noteNumber);
    }
  }

  btnMidiConnect.addEventListener('click', scanMidiDevices);
  btnScanMidi.addEventListener('click', scanMidiDevices);

  // --- Oscilloscope & Real-time Meters ---
  function startVisualizer() {
    const canvas = scopeCanvas;
    const ctx = canvas.getContext('2d');
    const timeData = new Uint8Array(analyser.fftSize);
    const freqData = new Uint8Array(analyser.frequencyBinCount);

    function render() {
      requestAnimationFrame(render);
      analyser.getByteTimeDomainData(timeData);
      analyser.getByteFrequencyData(freqData);

      // Meter calculation
      let sum = 0;
      for (let i = 0; i < timeData.length; i++) {
        const val = (timeData[i] - 128) / 128;
        sum += val * val;
      }
      const rms = Math.sqrt(sum / timeData.length);
      const meterPercent = Math.min(100, rms * 280);
      meterL.style.height = meterPercent + '%';
      meterR.style.height = (meterPercent * 0.95) + '%';

      // Scope canvas rendering
      ctx.fillStyle = '#090a0f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Frequency bars (background)
      const barWidth = (canvas.width / freqData.length) * 2;
      let bx = 0;
      for (let i = 0; i < freqData.length; i++) {
        const barHeight = (freqData[i] / 255) * canvas.height;
        ctx.fillStyle = 'rgba(0, 242, 254, 0.08)';
        ctx.fillRect(bx, canvas.height - barHeight, barWidth - 1, barHeight);
        bx += barWidth;
      }

      // Waveform trace (foreground)
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#00f2fe';
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#00f2fe';
      ctx.beginPath();

      const sliceWidth = canvas.width / timeData.length;
      let x = 0;
      for (let i = 0; i < timeData.length; i++) {
        const v = timeData[i] / 128.0;
        const y = (v * canvas.height) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    render();
  }

  // --- Studio FX Rack Implementation ---
  let eqLowNode = null;
  let eqMidNode = null;
  let eqHighNode = null;
  let masterCompNode = null;
  let reverbGainNode = null;
  let masterLimiter = null;

  function buildStudioFxChain() {
    if (!audioCtx) return;

    // 3-Band Parametric EQ
    eqLowNode = audioCtx.createBiquadFilter();
    eqLowNode.type = 'lowshelf';
    eqLowNode.frequency.setValueAtTime(120, audioCtx.currentTime);
    eqLowNode.gain.setValueAtTime(0, audioCtx.currentTime);

    eqMidNode = audioCtx.createBiquadFilter();
    eqMidNode.type = 'peaking';
    eqMidNode.frequency.setValueAtTime(1000, audioCtx.currentTime);
    eqMidNode.Q.setValueAtTime(1.0, audioCtx.currentTime);
    eqMidNode.gain.setValueAtTime(0, audioCtx.currentTime);

    eqHighNode = audioCtx.createBiquadFilter();
    eqHighNode.type = 'highshelf';
    eqHighNode.frequency.setValueAtTime(6500, audioCtx.currentTime);
    eqHighNode.gain.setValueAtTime(0, audioCtx.currentTime);

    // Master Compressor
    masterCompNode = audioCtx.createDynamicsCompressor();
    masterCompNode.threshold.setValueAtTime(-18, audioCtx.currentTime);
    masterCompNode.knee.setValueAtTime(12, audioCtx.currentTime);
    masterCompNode.ratio.setValueAtTime(4, audioCtx.currentTime);
    masterCompNode.attack.setValueAtTime(0.005, audioCtx.currentTime);
    masterCompNode.release.setValueAtTime(0.15, audioCtx.currentTime);

    // Master Limiter (Hard ceiling protection)
    masterLimiter = audioCtx.createDynamicsCompressor();
    masterLimiter.threshold.setValueAtTime(-1.0, audioCtx.currentTime);
    masterLimiter.knee.setValueAtTime(0, audioCtx.currentTime);
    masterLimiter.ratio.setValueAtTime(20, audioCtx.currentTime);
    masterLimiter.attack.setValueAtTime(0.001, audioCtx.currentTime);
    masterLimiter.release.setValueAtTime(0.05, audioCtx.currentTime);

    // Reverb / Ambience effect (Stereo feedback comb network)
    const delayL = audioCtx.createDelay();
    delayL.delayTime.setValueAtTime(0.045, audioCtx.currentTime);
    const delayR = audioCtx.createDelay();
    delayR.delayTime.setValueAtTime(0.068, audioCtx.currentTime);
    const reverbFeedback = audioCtx.createGain();
    reverbFeedback.gain.setValueAtTime(0.35, audioCtx.currentTime);
    reverbGainNode = audioCtx.createGain();
    reverbGainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);

    // Wire EQ -> Compressor -> Limiter
    masterGain.connect(eqLowNode);
    eqLowNode.connect(eqMidNode);
    eqMidNode.connect(eqHighNode);
    eqHighNode.connect(masterCompNode);

    // Reverb send/return
    masterCompNode.connect(delayL);
    delayL.connect(delayR);
    delayR.connect(reverbFeedback);
    reverbFeedback.connect(delayL);
    delayR.connect(reverbGainNode);

    // Sum Dry + Wet into Limiter
    masterCompNode.connect(masterLimiter);
    reverbGainNode.connect(masterLimiter);

    // Wire up FX UI Controls
    setupFxControls();
  }

  function setupFxControls() {
    const fxEqLow = document.getElementById('fxEqLow');
    const fxEqMid = document.getElementById('fxEqMid');
    const fxEqHigh = document.getElementById('fxEqHigh');
    const valEqLow = document.getElementById('valEqLow');
    const valEqMid = document.getElementById('valEqMid');
    const valEqHigh = document.getElementById('valEqHigh');

    if (fxEqLow) {
      fxEqLow.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (valEqLow) valEqLow.textContent = (val > 0 ? '+' : '') + val + ' dB';
        if (eqLowNode && audioCtx) eqLowNode.gain.setValueAtTime(val, audioCtx.currentTime);
      });
    }
    if (fxEqMid) {
      fxEqMid.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (valEqMid) valEqMid.textContent = (val > 0 ? '+' : '') + val + ' dB';
        if (eqMidNode && audioCtx) eqMidNode.gain.setValueAtTime(val, audioCtx.currentTime);
      });
    }
    if (fxEqHigh) {
      fxEqHigh.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (valEqHigh) valEqHigh.textContent = (val > 0 ? '+' : '') + val + ' dB';
        if (eqHighNode && audioCtx) eqHighNode.gain.setValueAtTime(val, audioCtx.currentTime);
      });
    }

    const fxCompThresh = document.getElementById('fxCompThresh');
    const fxCompRatio = document.getElementById('fxCompRatio');
    const valCompThresh = document.getElementById('valCompThresh');
    const valCompRatio = document.getElementById('valCompRatio');

    if (fxCompThresh) {
      fxCompThresh.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (valCompThresh) valCompThresh.textContent = val + ' dB';
        if (masterCompNode && audioCtx) masterCompNode.threshold.setValueAtTime(val, audioCtx.currentTime);
      });
    }
    if (fxCompRatio) {
      fxCompRatio.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (valCompRatio) valCompRatio.textContent = val + ':1';
        if (masterCompNode && audioCtx) masterCompNode.ratio.setValueAtTime(val, audioCtx.currentTime);
      });
    }

    const fxReverbMix = document.getElementById('fxReverbMix');
    const valReverbMix = document.getElementById('valReverbMix');
    if (fxReverbMix) {
      fxReverbMix.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (valReverbMix) valReverbMix.textContent = Math.round(val * 100) + '%';
        if (reverbGainNode && audioCtx) reverbGainNode.gain.setValueAtTime(val * 0.8, audioCtx.currentTime);
      });
    }

    const toggleLimiter = document.getElementById('toggleLimiter');
    if (toggleLimiter) {
      toggleLimiter.addEventListener('change', (e) => {
        if (!masterLimiter || !audioCtx) return;
        if (e.target.checked) {
          masterLimiter.ratio.setValueAtTime(20, audioCtx.currentTime);
        } else {
          masterLimiter.ratio.setValueAtTime(1, audioCtx.currentTime);
        }
      });
    }
  }

  // --- 16-Step Beat Grid Sequencer ---
  const seqRows = [
    { id: 'kick', label: 'Kick 808', sound: 'kick' },
    { id: 'snare', label: 'Trap Snare', sound: 'snare' },
    { id: 'hat', label: 'Hi-Hat', sound: 'closedHat' },
    { id: 'perc', label: 'Clap / Rim', sound: 'openHat' }
  ];

  let seqMatrix = {
    kick: new Array(16).fill(false),
    snare: new Array(16).fill(false),
    hat: new Array(16).fill(false),
    perc: new Array(16).fill(false)
  };

  let seqCurrentStep = 0;
  let seqTimer = null;

  function initSequencer() {
    const container = document.getElementById('seqGridContainer');
    if (!container) return;
    container.innerHTML = '';

    seqRows.forEach(row => {
      const rowEl = document.createElement('div');
      rowEl.className = 'seq-row';

      const label = document.createElement('div');
      label.className = 'seq-row-label';
      label.textContent = row.label;
      rowEl.appendChild(label);

      const stepsEl = document.createElement('div');
      stepsEl.className = 'seq-steps';

      for (let s = 0; s < 16; s++) {
        const stepBtn = document.createElement('div');
        stepBtn.className = 'seq-step' + (seqMatrix[row.id][s] ? ' active' : '');
        stepBtn.dataset.row = row.id;
        stepBtn.dataset.step = s;

        stepBtn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          initAudio();
          seqMatrix[row.id][s] = !seqMatrix[row.id][s];
          stepBtn.classList.toggle('active', seqMatrix[row.id][s]);
          if (seqMatrix[row.id][s]) {
            triggerDrum(row.sound);
          }
        });

        stepsEl.appendChild(stepBtn);
      }

      rowEl.appendChild(stepsEl);
      container.appendChild(rowEl);
    });

    // Wire Sequencer Presets
    const btnSeqClear = document.getElementById('btnSeqClear');
    if (btnSeqClear) {
      btnSeqClear.addEventListener('click', () => {
        seqRows.forEach(r => seqMatrix[r.id].fill(false));
        updateSeqGridUI();
      });
    }

    const btnSeqPresetTrap = document.getElementById('btnSeqPresetTrap');
    if (btnSeqPresetTrap) {
      btnSeqPresetTrap.addEventListener('click', () => {
        seqRows.forEach(r => seqMatrix[r.id].fill(false));
        // Classic Trap beat
        [0, 8, 10].forEach(s => seqMatrix.kick[s] = true);
        [4, 12].forEach(s => seqMatrix.snare[s] = true);
        [0, 2, 4, 6, 8, 10, 12, 14].forEach(s => seqMatrix.hat[s] = true);
        [4, 12].forEach(s => seqMatrix.perc[s] = true);
        updateSeqGridUI();
      });
    }

    const btnSeqPresetBoom = document.getElementById('btnSeqPresetBoom');
    if (btnSeqPresetBoom) {
      btnSeqPresetBoom.addEventListener('click', () => {
        seqRows.forEach(r => seqMatrix[r.id].fill(false));
        // Boom Bap beat
        [0, 6, 10].forEach(s => seqMatrix.kick[s] = true);
        [4, 12].forEach(s => seqMatrix.snare[s] = true);
        for (let s = 0; s < 16; s += 2) seqMatrix.hat[s] = true;
        updateSeqGridUI();
      });
    }

    const btnSeqRandom = document.getElementById('btnSeqRandom');
    if (btnSeqRandom) {
      btnSeqRandom.addEventListener('click', () => {
        seqRows.forEach(r => {
          for (let s = 0; s < 16; s++) {
            seqMatrix[r.id][s] = Math.random() < 0.28;
          }
        });
        updateSeqGridUI();
      });
    }

    // Default to Trap preset
    if (btnSeqPresetTrap) btnSeqPresetTrap.click();
  }

  function updateSeqGridUI() {
    seqRows.forEach(row => {
      for (let s = 0; s < 16; s++) {
        const stepEl = document.querySelector(`.seq-step[data-row="${row.id}"][data-step="${s}"]`);
        if (stepEl) {
          stepEl.classList.toggle('active', seqMatrix[row.id][s]);
        }
      }
    });
  }

  // Hook sequencer playback into transport loop
  function stepSequencer() {
    seqCurrentStep = (seqCurrentStep + 1) % 16;
    const seqStepDisplay = document.getElementById('seqStepDisplay');
    if (seqStepDisplay) {
      seqStepDisplay.textContent = `Step ${seqCurrentStep + 1}/16`;
    }

    // Trigger active drum sounds for this step
    seqRows.forEach(row => {
      if (seqMatrix[row.id][seqCurrentStep]) {
        triggerDrum(row.sound);
      }
    });

    // Visual playhead indicator
    document.querySelectorAll('.seq-step').forEach(el => el.classList.remove('playing'));
    document.querySelectorAll(`.seq-step[data-step="${seqCurrentStep}"]`).forEach(el => el.classList.add('playing'));
  }

  // Integrate sequencer clock with transport play/pause
  if (btnPlay) {
    btnPlay.addEventListener('click', () => {
      if (isPlaying) {
        startSequencerClock();
      } else {
        stopSequencerClock();
      }
    });
  }

  function startSequencerClock() {
    stopSequencerClock();
    const bpmVal = currentBpm || 120;
    const intervalMs = (60 / bpmVal / 4) * 1000; // 16th notes
    seqTimer = setInterval(stepSequencer, intervalMs);
  }

  function stopSequencerClock() {
    if (seqTimer) {
      clearInterval(seqTimer);
      seqTimer = null;
    }
    document.querySelectorAll('.seq-step').forEach(el => el.classList.remove('playing'));
  }

  const bpmInput = document.getElementById('bpmInput');
  if (bpmInput) {
    bpmInput.addEventListener('change', () => {
      if (isPlaying) startSequencerClock();
    });
  }

  // --- Export Master WAV Mixdown ---
  const btnExportMix = document.getElementById('btnExportMix');
  if (btnExportMix) {
    btnExportMix.addEventListener('click', () => {
      initAudio();
      exportMasterWav();
    });
  }

  function exportMasterWav() {
    if (!audioCtx) return;
    const sampleRate = audioCtx.sampleRate;
    const duration = 8; // 8-second export snippet of active beat & sequence
    const numChannels = 2;
    const numFrames = sampleRate * duration;

    // Use OfflineAudioContext for clean studio render
    const OfflineCtxClass = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtxClass) {
      alert('OfflineAudioContext not supported in this browser.');
      return;
    }

    const offlineCtx = new OfflineCtxClass(numChannels, numFrames, sampleRate);
    const bpmVal = currentBpm || 120;
    const stepDuration = (60 / bpmVal) / 4;

    // Render sequence to offline buffer
    for (let loop = 0; loop < Math.ceil(duration / (stepDuration * 16)); loop++) {
      for (let s = 0; s < 16; s++) {
        const time = (loop * 16 + s) * stepDuration;
        if (time >= duration) break;

        if (seqMatrix.kick[s]) {
          const osc = offlineCtx.createOscillator();
          const gain = offlineCtx.createGain();
          osc.frequency.setValueAtTime(150, time);
          osc.frequency.exponentialRampToValueAtTime(38, time + 0.12);
          gain.gain.setValueAtTime(1.0, time);
          gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);
          osc.connect(gain);
          gain.connect(offlineCtx.destination);
          osc.start(time);
          osc.stop(time + 0.35);
        }

        if (seqMatrix.snare[s]) {
          const osc = offlineCtx.createOscillator();
          const gain = offlineCtx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(180, time);
          gain.gain.setValueAtTime(0.4, time);
          gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
          osc.connect(gain);
          gain.connect(offlineCtx.destination);
          osc.start(time);
          osc.stop(time + 0.15);
        }

        if (seqMatrix.hat[s]) {
          const osc = offlineCtx.createOscillator();
          const gain = offlineCtx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(8000, time);
          gain.gain.setValueAtTime(0.15, time);
          gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
          osc.connect(gain);
          gain.connect(offlineCtx.destination);
          osc.start(time);
          osc.stop(time + 0.05);
        }
      }
    }

    // Render audio
    offlineCtx.startRendering().then(renderedBuffer => {
      const wavBlob = audioBufferToWavBlob(renderedBuffer);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CodeVeinz_Mix_${Date.now()}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }).catch(err => {
      console.error('Master export render failed:', err);
    });
  }

  function audioBufferToWavBlob(buffer) {
    const numOfChan = buffer.numberOfChannels;
    const length = buffer.length * numOfChan * 2 + 44;
    const out = new DataView(new ArrayBuffer(length));
    const channels = [];
    let sample = 0;
    let offset = 0;
    let pos = 0;

    function setUint16(data) { out.setUint16(pos, data, true); pos += 2; }
    function setUint32(data) { out.setUint32(pos, data, true); pos += 4; }

    // write WAVE header
    setUint32(0x46464952); // "RIFF"
    setUint32(length - 8); // file length - 8
    setUint32(0x45564157); // "WAVE"
    setUint32(0x20746d66); // "fmt " chunk
    setUint32(16); // length = 16
    setUint16(1); // PCM (uncompressed)
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
    setUint16(numOfChan * 2); // block-align
    setUint16(16); // 16-bit
    setUint32(0x61746164); // "data" - chunk
    setUint32(length - pos - 4); // chunk length

    for (let i = 0; i < buffer.numberOfChannels; i++) {
      channels.push(buffer.getChannelData(i));
    }

    while (pos < length) {
      for (let i = 0; i < numOfChan; i++) {
        sample = Math.max(-1, Math.min(1, channels[i][offset]));
        sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
        out.setInt16(pos, sample, true);
        pos += 2;
      }
      offset++;
    }

    return new Blob([out.buffer], { type: 'audio/wav' });
  }

  // --- Mobile Orientation Overlay Dismissal ---
  const btnDismissHint = document.getElementById('btnDismissHint');
  const portraitHint = document.getElementById('portraitHint');
  if (btnDismissHint && portraitHint) {
    btnDismissHint.addEventListener('click', () => {
      portraitHint.style.display = 'none';
    });
  }

  // --- Service Worker Registration for PWA ---
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(reg => {
        console.log('CodeVeinz ServiceWorker registered:', reg.scope);
      }).catch(err => {
        console.warn('ServiceWorker registration error:', err);
      });
    });
  }

  // Auto-init on page load
  initSequencer();
  buildKeyboard();
  window.addEventListener('click', () => initAudio(), { once: true });
  window.addEventListener('touchstart', () => initAudio(), { once: true });
})();
