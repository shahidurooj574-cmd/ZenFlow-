/**
 * ZenFlow Application JavaScript
 * Focus Timer, Synthesized Soundboard, Dynamic Activity Log, and System clock.
 */
document.addEventListener('DOMContentLoaded', () => {
  // ==========================================================================
  // 1. Clock Component
  // ==========================================================================
  const clockElement = document.getElementById('live-clock');
  function updateClock() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // '0' should be '12'
    const formattedHours = String(hours).padStart(2, '0');
    clockElement.textContent = `${formattedHours}:${minutes}:${seconds} ${ampm}`;
  }
  
  setInterval(updateClock, 1000);
  updateClock(); // Initial run
  // ==========================================================================
  // 2. Theme Switching Component
  // ==========================================================================
  const themeButtons = document.querySelectorAll('.theme-btn');
  const htmlElement = document.documentElement;
  // Retrieve saved theme or default to 'zen'
  const savedTheme = localStorage.getItem('zenflow-theme') || 'zen';
  setTheme(savedTheme);
  themeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const selectedTheme = btn.getAttribute('data-theme-val');
      setTheme(selectedTheme);
    });
  });
  function setTheme(themeName) {
    htmlElement.setAttribute('data-theme', themeName);
    localStorage.setItem('zenflow-theme', themeName);
    // Update active button classes and accessibility attributes
    themeButtons.forEach(btn => {
      const isSelected = btn.getAttribute('data-theme-val') === themeName;
      if (isSelected) {
        btn.classList.add('active');
        btn.setAttribute('aria-checked', 'true');
      } else {
        btn.classList.remove('active');
        btn.setAttribute('aria-checked', 'false');
      }
    });
  }
  // ==========================================================================
  // 3. Web Audio API Ambient Sound Synthesizer
  // ==========================================================================
  let audioCtx = null;
  const soundStates = {
    rain: { active: false, gainVal: 0.5, source: null, gainNode: null, type: 'rain' },
    ocean: { active: false, gainVal: 0.5, source: null, gainNode: null, type: 'ocean' },
    wind: { active: false, gainVal: 0.5, source: null, gainNode: null, type: 'wind' },
    cafe: { active: false, gainVal: 0.5, source: null, gainNode: null, type: 'cafe' }
  };
  // Pre-cached buffers
  let whiteNoiseBuffer = null;
  let pinkNoiseBuffer = null;
  let brownNoiseBuffer = null;
  // Procedural audio scheduling timers
  let rainDropperInterval = null;
  let hearthCracklerInterval = null;
  // LFO & Filter objects for modulation
  let oceanLfo = null;
  let windLfo = null;
  // Sound triggers
  const soundToggles = {
    rain: document.getElementById('btn-rain'),
    ocean: document.getElementById('btn-ocean'),
    wind: document.getElementById('btn-wind'),
    cafe: document.getElementById('btn-cafe')
  };
  const volumeSliders = {
    rain: document.getElementById('vol-rain'),
    ocean: document.getElementById('vol-ocean'),
    wind: document.getElementById('vol-wind'),
    cafe: document.getElementById('vol-cafe')
  };
  const audioAlertBanner = document.getElementById('audio-context-init-alert');
  // Initialize Audio Context on click
  function initAudioContext() {
    if (audioCtx) return;
    
    // Create AudioContext (supporting vendor prefixes)
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
    
    // Generate sound buffers
    generateBuffers();
    
    // Hide init alert banner
    audioAlertBanner.classList.add('hidden');
  }
  // Generate audio noise buffers procedurally
  function generateBuffers() {
    const sampleRate = audioCtx.sampleRate;
    const bufferSize = sampleRate * 2; // 2 seconds loop
    // 1. White Noise Buffer (Ocean, Wind)
    whiteNoiseBuffer = audioCtx.createBuffer(1, bufferSize, sampleRate);
    const whiteData = whiteNoiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      whiteData[i] = Math.random() * 2 - 1;
    }
    // 2. Pink Noise Buffer (Rain) - Kellet Filter approximation
    pinkNoiseBuffer = audioCtx.createBuffer(1, bufferSize, sampleRate);
    const pinkData = pinkNoiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pinkData[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      pinkData[i] *= 0.11; // Normalize amplitude
      b6 = white * 0.115926;
    }
    // 3. Brown Noise Buffer (Hearth Fireplace)
    brownNoiseBuffer = audioCtx.createBuffer(1, bufferSize, sampleRate);
    const brownData = brownNoiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      brownData[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = brownData[i];
      brownData[i] *= 3.5; // Normalize amplitude
    }
  }
  // Setup Event Listeners for Soundboard
  Object.keys(soundStates).forEach(soundKey => {
    const btn = soundToggles[soundKey];
    const slider = volumeSliders[soundKey];
    btn.addEventListener('click', () => {
      // Initialize on first click
      initAudioContext();
      
      // Resume context if suspended (browser security)
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      toggleSound(soundKey);
    });
    slider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      soundStates[soundKey].gainVal = val;
      if (soundStates[soundKey].gainNode) {
        soundStates[soundKey].gainNode.gain.setValueAtTime(val, audioCtx.currentTime);
      }
    });
  });
  // Start & Stop individual procedural sounds
  function toggleSound(soundId) {
    const state = soundStates[soundId];
    const btn = soundToggles[soundId];
    const slider = volumeSliders[soundId];
    const row = document.getElementById(`sound-row-${soundId}`);
    if (state.active) {
      // Turn Off
      state.active = false;
      btn.setAttribute('aria-pressed', 'false');
      btn.querySelector('.sound-state-label').textContent = 'Off';
      row.classList.remove('active');
      slider.disabled = true;
      
      stopSoundSynthesis(soundId);
    } else {
      // Turn On
      state.active = true;
      btn.setAttribute('aria-pressed', 'true');
      btn.querySelector('.sound-state-label').textContent = 'On';
      row.classList.add('active');
      slider.disabled = false;
      
      startSoundSynthesis(soundId);
    }
  }
  function startSoundSynthesis(soundId) {
    const state = soundStates[soundId];
    
    // Create local gain node
    state.gainNode = audioCtx.createGain();
    state.gainNode.gain.setValueAtTime(state.gainVal, audioCtx.currentTime);
    state.gainNode.connect(audioCtx.destination);
    if (soundId === 'rain') {
      // 1. Rain Synthesizer (Filtered Pink Noise + Droplet Impulses)
      state.source = audioCtx.createBufferSource();
      state.source.buffer = pinkNoiseBuffer;
      state.source.loop = true;
      const rainFilter = audioCtx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 1000;
      state.source.connect(rainFilter);
      rainFilter.connect(state.gainNode);
      state.source.start(0);
      // Raindroplet scheduler
      rainDropperInterval = setInterval(() => {
        if (Math.random() > 0.3) {
          scheduleRaindrop(audioCtx.currentTime, state.gainNode);
        }
      }, 150);
    } else if (soundId === 'ocean') {
      // 2. Ocean Waves (White noise + slow filter sweep)
      state.source = audioCtx.createBufferSource();
      state.source.buffer = whiteNoiseBuffer;
      state.source.loop = true;
      const oceanFilter = audioCtx.createBiquadFilter();
      oceanFilter.type = 'lowpass';
      oceanFilter.frequency.value = 500;
      oceanFilter.Q.value = 1.0;
      // Modulating LFO (Wave swells)
      oceanLfo = audioCtx.createOscillator();
      oceanLfo.frequency.value = 0.08; // 1 wave every 12.5 seconds
      const lfoGain = audioCtx.createGain();
      lfoGain.gain.value = 350; // Sweeps lowpass between 150Hz and 850Hz
      oceanLfo.connect(lfoGain);
      lfoGain.connect(oceanFilter.frequency);
      
      state.source.connect(oceanFilter);
      oceanFilter.connect(state.gainNode);
      oceanLfo.start(0);
      state.source.start(0);
    } else if (soundId === 'wind') {
      // 3. Wind gusts (White noise + dynamic bandpass Q sweep)
      state.source = audioCtx.createBufferSource();
      state.source.buffer = whiteNoiseBuffer;
      state.source.loop = true;
      const windFilter = audioCtx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 400;
      windFilter.Q.value = 2.5;
      // Wind gust modulator LFO
      windLfo = audioCtx.createOscillator();
      windLfo.frequency.value = 0.15; // Shorter gust sweeps
      const windLfoGain = audioCtx.createGain();
      windLfoGain.gain.value = 200; // Modulates between 200Hz and 600Hz
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);
      state.source.connect(windFilter);
      windFilter.connect(state.gainNode);
      windLfo.start(0);
      state.source.start(0);
    } else if (soundId === 'cafe') {
      // 4. Cozy Hearth Fire (Brown noise + fireplace pops)
      state.source = audioCtx.createBufferSource();
      state.source.buffer = brownNoiseBuffer;
      state.source.loop = true;
      const hearthFilter = audioCtx.createBiquadFilter();
      hearthFilter.type = 'lowpass';
      hearthFilter.frequency.value = 350;
      state.source.connect(hearthFilter);
      hearthFilter.connect(state.gainNode);
      state.source.start(0);
      // Firewood crackle scheduler
      hearthCracklerInterval = setInterval(() => {
        if (Math.random() > 0.4) {
          scheduleFireCrack(audioCtx.currentTime, state.gainNode);
        }
      }, 250);
    }
  }
  function stopSoundSynthesis(soundId) {
    const state = soundStates[soundId];
    
    // Stop buffer source
    if (state.source) {
      try {
        state.source.stop();
      } catch (e) {}
      state.source = null;
    }
    // Stop schedulers
    if (soundId === 'rain' && rainDropperInterval) {
      clearInterval(rainDropperInterval);
      rainDropperInterval = null;
    }
    if (soundId === 'cafe' && hearthCracklerInterval) {
      clearInterval(hearthCracklerInterval);
      hearthCracklerInterval = null;
    }
    // Stop LFO oscillators
    if (soundId === 'ocean' && oceanLfo) {
      try { oceanLfo.stop(); } catch (e) {}
      oceanLfo = null;
    }
    if (soundId === 'wind' && windLfo) {
      try { windLfo.stop(); } catch (e) {}
      windLfo = null;
    }
    // Disconnect and clean gain node
    if (state.gainNode) {
      state.gainNode.disconnect();
      state.gainNode = null;
    }
  }
  // Synthesize custom raindrop impact details
  function scheduleRaindrop(time, destinationNode) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    // Start drop high and sweep frequency down rapidly
    osc.frequency.setValueAtTime(600 + Math.random() * 800, time);
    osc.frequency.exponentialRampToValueAtTime(150, time + 0.04);
    gain.gain.setValueAtTime(0.01 + Math.random() * 0.02, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
    osc.connect(gain);
    gain.connect(destinationNode);
    osc.start(time);
    osc.stop(time + 0.05);
  }
  // Synthesize custom wooden crackle sparks
  function scheduleFireCrack(time, destinationNode) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    // Crackles are very high pitch clicks
    osc.frequency.setValueAtTime(3000 + Math.random() * 5000, time);
    
    gain.gain.setValueAtTime(0.02 + Math.random() * 0.05, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.01);
    osc.connect(gain);
    gain.connect(destinationNode);
    osc.start(time);
    osc.stop(time + 0.02);
  }
  // Beautiful Ambient Bell Chime to indicate timer completion
  function playZenChime() {
    if (!audioCtx) return;
    
    const now = audioCtx.currentTime;
    // Harmonic C-Major Chord (arpeggiated)
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25]; // C4, E4, G4, C5, E5
    
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      
      // Decay profile
      gainNode.gain.setValueAtTime(0, now + i * 0.08);
      gainNode.gain.linearRampToValueAtTime(0.12, now + i * 0.08 + 0.03);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 2.0); // 2 second rings
      
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 2.2);
    });
  }
  // ==========================================================================
  // 4. Pomodoro Focus Timer Component
  // ==========================================================================
  let timerInterval = null;
  let timerMode = 'work'; // 'work', 'short-break', 'long-break'
  let timerState = 'idle'; // 'idle', 'running', 'paused'
  
  // Default values (minutes)
  const timerDurations = {
    work: 25,
    'short-break': 5,
    'long-break': 15
  };
  // Load custom timer settings if saved
  const savedDurations = localStorage.getItem('zenflow-durations');
  if (savedDurations) {
    try {
      const parsed = JSON.parse(savedDurations);
      Object.assign(timerDurations, parsed);
    } catch(e) {}
  }
  let timeLeft = timerDurations[timerMode] * 60;
  let totalDuration = timeLeft;
  // DOM Elements
  const timeDisplay = document.getElementById('time-display');
  const timerProgress = document.getElementById('timer-progress');
  const timerStateLabel = document.getElementById('timer-state-label');
  const btnPlay = document.getElementById('btn-timer-play');
  const btnReset = document.getElementById('btn-timer-reset');
  const btnSettings = document.getElementById('btn-timer-settings');
  const settingsDrawer = document.getElementById('timer-settings-drawer');
  const btnApplySettings = document.getElementById('btn-apply-settings');
  
  // Custom Settings Inputs
  const inputWork = document.getElementById('input-work');
  const inputShort = document.getElementById('input-short');
  const inputLong = document.getElementById('input-long');
  // Fill in inputs initially
  inputWork.value = timerDurations.work;
  inputShort.value = timerDurations['short-break'];
  inputLong.value = timerDurations['long-break'];
  // Circle progress math parameters
  const circleCircumference = 597; // 2 * PI * 95
  // Tab switching buttons
  const modeButtons = {
    work: document.getElementById('mode-work'),
    'short-break': document.getElementById('mode-short'),
    'long-break': document.getElementById('mode-long')
  };
  // Setup tab switches
  Object.keys(modeButtons).forEach(modeKey => {
    modeButtons[modeKey].addEventListener('click', () => {
      if (timerState === 'running') {
        if (!confirm('Abandon current active focus timer session?')) return;
      }
      setTimerMode(modeKey);
    });
  });
  function setTimerMode(mode) {
    timerMode = mode;
    
    // UI active tab styles
    Object.keys(modeButtons).forEach(key => {
      if (key === mode) {
        modeButtons[key].classList.add('active');
      } else {
        modeButtons[key].classList.remove('active');
      }
    });
    resetTimer();
  }
  function updateTimerVisuals() {
    // 1. Digital text countdown
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    timeDisplay.textContent = formattedTime;
    // Update browser window/tab title dynamically
    const modeName = timerMode === 'work' ? 'Focus' : 'Break';
    document.title = timerState === 'running' ? `(${formattedTime}) ZenFlow` : `ZenFlow // Focus Haven`;
    // 2. Circular track visual progress
    const progressFraction = timeLeft / totalDuration;
    // Stroke dashoffset: 597 (empty) to 0 (full)
    const offset = circleCircumference - (progressFraction * circleCircumference);
    timerProgress.style.strokeDashoffset = offset;
  }
  function startTimer() {
    initAudioContext();
    timerState = 'running';
    timerStateLabel.textContent = timerMode === 'work' ? 'Stay Focused...' : 'Relax & Breathe';
    
    // Toggle play icon states
    btnPlay.querySelector('.icon-play').classList.add('hidden');
    btnPlay.querySelector('.icon-pause').classList.remove('hidden');
    timerInterval = setInterval(() => {
      timeLeft--;
      if (timeLeft < 0) {
        // Session ended
        handleTimerEnd();
      } else {
        updateTimerVisuals();
      }
    }, 1000);
  }
  function pauseTimer() {
    timerState = 'paused';
    timerStateLabel.textContent = 'Session paused';
    
    // Toggle play icon states
    btnPlay.querySelector('.icon-play').classList.remove('hidden');
    btnPlay.querySelector('.icon-pause').classList.add('hidden');
    clearInterval(timerInterval);
    timerInterval = null;
    
    document.title = `ZenFlow // Focus Haven`;
  }
  function resetTimer() {
    pauseTimer();
    timerState = 'idle';
    timerStateLabel.textContent = 'Tap start to begin';
    
    timeLeft = timerDurations[timerMode] * 60;
    totalDuration = timeLeft;
    updateTimerVisuals();
  }
  function handleTimerEnd() {
    clearInterval(timerInterval);
    timerInterval = null;
    timerState = 'idle';
    // Play synthesized bell chime
    playZenChime();
    // Flash the title or display notification
    alert(timerMode === 'work' ? 'Focus session completed! Time for a short break.' : 'Break completed! Ready to focus?');
    // Auto switch modes to guide the user
    if (timerMode === 'work') {
      setTimerMode('short-break');
    } else {
      setTimerMode('work');
    }
  }
  // Play / Pause event
  btnPlay.addEventListener('click', () => {
    if (timerState === 'running') {
      pauseTimer();
    } else {
      startTimer();
    }
  });
  // Reset button event
  btnReset.addEventListener('click', resetTimer);
  // Settings Drawer Toggle
  btnSettings.addEventListener('click', () => {
    settingsDrawer.classList.toggle('hidden');
  });
  // Apply timer settings
  btnApplySettings.addEventListener('click', () => {
    const workVal = parseInt(inputWork.value);
    const shortVal = parseInt(inputShort.value);
    const longVal = parseInt(inputLong.value);
    // Basic Validation
    if (isNaN(workVal) || workVal < 1 || isNaN(shortVal) || shortVal < 1 || isNaN(longVal) || longVal < 1) {
      alert('Please enter positive integer values for all intervals.');
      return;
    }
    timerDurations.work = workVal;
    timerDurations['short-break'] = shortVal;
    timerDurations['long-break'] = longVal;
    // Save to localStorage
    localStorage.setItem('zenflow-durations', JSON.stringify(timerDurations));
    
    // Apply immediately and hide drawer
    resetTimer();
    settingsDrawer.classList.add('hidden');
  });
  // Close Settings panel if clicked outside the timer card
  document.addEventListener('click', (e) => {
    const isClickInsideCard = document.getElementById('timer-section').contains(e.target);
    if (!isClickInsideCard) {
      settingsDrawer.classList.add('hidden');
    }
  });
  // Initial draw of timer visual components
  updateTimerVisuals();
  // ==========================================================================
  // 5. Dynamic Intent / Focus Log Component (Journal)
  // ==========================================================================
  const journalForm = document.getElementById('journal-form');
  const taskInput = document.getElementById('task-input');
  const taskListUl = document.getElementById('task-list-ul');
  const emptyStatePlaceholder = document.getElementById('journal-empty-state');
  // Tasks dataset
  let taskList = [];
  // Load from local storage
  const savedTasks = localStorage.getItem('zenflow-tasks');
  if (savedTasks) {
    try {
      taskList = JSON.parse(savedTasks);
      renderTasks();
    } catch(e) {}
  }
  journalForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const text = taskInput.value.trim();
    if (!text) return;
    // Find checked tag value
    const checkedTagRadio = document.querySelector('input[name="task-tag"]:checked');
    const tag = checkedTagRadio ? checkedTagRadio.value : 'Work';
    const newTask = {
      id: 'task_' + Date.now() + '_' + Math.floor(Math.random()*100),
      text: text,
      tag: tag,
      completed: false
    };
    taskList.unshift(newTask); // Add to beginning of array
    saveTasks();
    renderTasks();
    
    // Reset fields
    taskInput.value = '';
    taskInput.focus();
  });
  function renderTasks() {
    taskListUl.innerHTML = '';
    
    if (taskList.length === 0) {
      emptyStatePlaceholder.classList.remove('hidden');
      return;
    }
    emptyStatePlaceholder.classList.add('hidden');
    taskList.forEach(task => {
      const li = document.createElement('li');
      li.className = `task-item ${task.completed ? 'completed' : ''}`;
      li.setAttribute('data-id', task.id);
      // Create checkbox SVG Check element dynamically
      const checkboxContent = `
        <button class="checkbox-btn" aria-label="Toggle completed state for ${task.text}">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </button>
      `;
      // Create Delete icon element dynamically
      const deleteButtonContent = `
        <button class="task-delete-btn" aria-label="Delete task ${task.text}">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      `;
      // Tag class resolution
      const tagLower = task.tag.toLowerCase();
      li.innerHTML = `
        <div class="task-item-left">
          ${checkboxContent}
          <div class="task-details">
            <span class="task-text">${task.text}</span>
            <span class="task-tag-badge badge-${tagLower}">${getTagIcon(task.tag)} ${task.tag}</span>
          </div>
        </div>
        ${deleteButtonContent}
      `;
      // Event listener for completion toggler
      li.querySelector('.checkbox-btn').addEventListener('click', () => {
        toggleTaskCompleted(task.id);
      });
      // Event listener for task deleting
      li.querySelector('.task-delete-btn').addEventListener('click', () => {
        deleteTask(task.id, li);
      });
      taskListUl.appendChild(li);
    });
  }
  function getTagIcon(tag) {
    switch (tag) {
      case 'Work': return '💻';
      case 'Creative': return '🎨';
      case 'Study': return '📚';
      case 'Zen': return '🍃';
      default: return '📍';
    }
  }
  function toggleTaskCompleted(taskId) {
    taskList = taskList.map(task => {
      if (task.id === taskId) {
        return { ...task, completed: !task.completed };
      }
      return task;
    });
    saveTasks();
    renderTasks();
  }
  function deleteTask(taskId, domElement) {
    domElement.classList.add('removing');
    
    // Wait for slide-out CSS transition before removing from state and DOM
    domElement.addEventListener('animationend', () => {
      taskList = taskList.filter(task => task.id !== taskId);
      saveTasks();
      renderTasks();
    });
  }
  function saveTasks() {
    localStorage.setItem('zenflow-tasks', JSON.stringify(taskList));
  }
});
