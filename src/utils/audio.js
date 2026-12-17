// Portfolio Theme Song & Tactile Sound Engine (OFF / LOW / HIGH)
// Synthesizes a dark-minimalist architectural synth groove using Web Audio API

const STORAGE_KEY = 'ayush_portfolio_sound_level';

const VOLUME_MAP = {
  off: 0,
  low: 0.20,
  high: 0.58,
};

let audioCtx = null;
let masterGain = null;
let musicBus = null;
let delayNode = null;
let delayFeedback = null;
let compressor = null;
let noiseBuffer = null;

// Initial persisted level ('off' | 'low' | 'high'), default 'low'
const loadInitialLevel = () => {
  if (typeof window === 'undefined') return 'low';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'off' || saved === 'low' || saved === 'high') {
      return saved;
    }
  } catch (e) {}
  return 'low';
};

let soundLevel = loadInitialLevel();
let isAudioMuted = soundLevel === 'off';
let isPlaying = false;
let schedulerTimer = null;
let nextStepTime = 0;
let currentStep = 0;

// Pub/Sub listeners for React UI sync
const listeners = new Set();

const notifyListeners = () => {
  const snapshot = getAudioState();
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch (e) {}
  });
};

export const getSoundLevel = () => soundLevel;

export const getAudioState = () => ({
  level: soundLevel,
  isPlaying: isPlaying && soundLevel !== 'off',
  needsInteraction: soundLevel !== 'off' && (!audioCtx || audioCtx.state !== 'running'),
});

export const subscribeAudioState = (listener) => {
  listeners.add(listener);
  listener(getAudioState());
  return () => listeners.delete(listener);
};

// Initialize AudioContext and master audio routing graph
const ensureAudioGraph = () => {
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();

    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, audioCtx.currentTime);
    compressor.knee.setValueAtTime(18, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(4, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.005, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.18, audioCtx.currentTime);

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(VOLUME_MAP[soundLevel], audioCtx.currentTime);

    musicBus = audioCtx.createGain();
    musicBus.gain.setValueAtTime(1.0, audioCtx.currentTime);

    // Atmospheric stereo delay for synth plucks
    delayNode = audioCtx.createDelay(1.0);
    delayNode.delayTime.setValueAtTime(0.326, audioCtx.currentTime); // dotted-8th at ~92 BPM
    delayFeedback = audioCtx.createGain();
    delayFeedback.gain.setValueAtTime(0.32, audioCtx.currentTime);

    const delayFilter = audioCtx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(1800, audioCtx.currentTime);

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(musicBus);

    musicBus.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(audioCtx.destination);

    // Pre-build reusable white noise buffer for minimal hi-hat groove
    const bufLen = Math.floor(audioCtx.sampleRate * 0.2);
    noiseBuffer = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    audioCtx.onstatechange = () => {
      if (audioCtx.state === 'running' && soundLevel !== 'off' && !schedulerTimer) {
        startSequencer();
      }
      notifyListeners();
    };
  }

  return audioCtx;
};

// =========================================================================
// PROCEDURAL DARK ARCHITECTURAL SYNTH THEME (~92 BPM, 4-BAR LOOP = 64 STEPS)
// Progression: Am9 -> Fmaj7 -> Dm9 -> Em7
// =========================================================================
const BPM = 92;
const STEP_DUR = 60 / BPM / 4; // 16th note duration (~0.163s)

// Frequencies in Hz
const CHORDS = [
  // Bar 0: Am9 (A2 bass, C4 E4 G4 B4 pad)
  { bass: 55.0, pad: [220.0, 261.63, 329.63, 493.88], arp: [440.0, 523.25, 659.25, 493.88, 659.25, 783.99, 659.25, 523.25] },
  // Bar 1: Fmaj7 (F1/F2 bass, A3 C4 E4 G4 pad)
  { bass: 43.65, pad: [174.61, 261.63, 329.63, 392.0], arp: [349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 392.0, 523.25] },
  // Bar 2: Dm9 (D2 bass, F3 A3 C4 E4 pad)
  { bass: 73.42, pad: [146.83, 220.0, 261.63, 329.63], arp: [293.66, 349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 349.23] },
  // Bar 3: Em7 (E2 bass, G3 B3 D4 F#4/G4 pad)
  { bass: 82.41, pad: [164.81, 246.94, 293.66, 392.0], arp: [329.63, 392.0, 493.88, 587.33, 493.88, 392.0, 493.88, 587.33] },
];

const triggerPadChord = (freqArray, time) => {
  if (!audioCtx || !musicBus) return;
  const dur = STEP_DUR * 16;

  freqArray.forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime((idx - 1.5) * 4, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, time);
    filter.frequency.linearRampToValueAtTime(1150, time + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(650, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.065, time + 0.45);
    gain.gain.setValueAtTime(0.055, time + dur - 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(musicBus);

    osc.start(time);
    osc.stop(time + dur + 0.05);
  });
};

const triggerSubBass = (freq, time, durationSteps = 4) => {
  if (!audioCtx || !musicBus) return;
  const dur = STEP_DUR * durationSteps;

  const oscSub = audioCtx.createOscillator();
  const oscHarm = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  oscSub.type = 'sine';
  oscSub.frequency.setValueAtTime(freq, time);

  oscHarm.type = 'triangle';
  oscHarm.frequency.setValueAtTime(freq * 2, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(320, time);
  filter.frequency.exponentialRampToValueAtTime(140, time + dur);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.24, time + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  oscSub.connect(gain);
  oscHarm.connect(filter);
  filter.connect(gain);
  gain.connect(musicBus);

  oscSub.start(time);
  oscHarm.start(time);
  oscSub.stop(time + dur + 0.04);
  oscHarm.stop(time + dur + 0.04);
};

const triggerPluck = (freq, time) => {
  if (!audioCtx || !musicBus) return;
  const dur = 0.34;

  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2400, time);
  filter.frequency.exponentialRampToValueAtTime(520, time + dur);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.08, time + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(musicBus);
  if (delayNode) gain.connect(delayNode);

  osc.start(time);
  osc.stop(time + dur + 0.05);
};

const triggerKick = (time) => {
  if (!audioCtx || !musicBus) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(115, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);

  gain.gain.setValueAtTime(0.28, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

  osc.connect(gain);
  gain.connect(musicBus);

  osc.start(time);
  osc.stop(time + 0.24);
};

const triggerHat = (time, accent = false) => {
  if (!audioCtx || !musicBus || !noiseBuffer) return;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(6500, time);

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(accent ? 0.032 : 0.016, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + (accent ? 0.065 : 0.035));

  src.connect(filter);
  filter.connect(gain);
  gain.connect(musicBus);

  src.start(time);
  src.stop(time + 0.08);
};

const scheduleStep = (step, time) => {
  const barIdx = Math.floor(step / 16) % CHORDS.length;
  const stepInBar = step % 16;
  const chord = CHORDS[barIdx];

  // 1. Pad chord swells every bar
  if (stepInBar === 0) {
    triggerPadChord(chord.pad, time);
  }

  // 2. Deep pulse bass pattern
  if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
    triggerSubBass(chord.bass, time, stepInBar === 0 ? 5 : 3.5);
  } else if (stepInBar === 14) {
    triggerSubBass(chord.bass * 1.5, time, 2); // gentle fifth pickup
  }

  // 3. Soft electric pluck melody (every 2 steps = 8th notes)
  if (stepInBar % 2 === 0) {
    const arpIdx = (stepInBar / 2) % chord.arp.length;
    // Skip a few notes for tasteful breathing space
    if (stepInBar !== 4 && stepInBar !== 12) {
      triggerPluck(chord.arp[arpIdx], time);
    }
  }

  // 4. Minimal architectural beat
  if (stepInBar === 0 || stepInBar === 8 || stepInBar === 10) {
    triggerKick(time);
  }
  if (stepInBar % 2 === 1) {
    triggerHat(time, stepInBar === 7 || stepInBar === 15);
  }
};

const startSequencer = () => {
  if (!audioCtx || soundLevel === 'off') return;
  if (schedulerTimer) return;

  isPlaying = true;
  nextStepTime = audioCtx.currentTime + 0.05;

  schedulerTimer = setInterval(() => {
    if (!audioCtx || audioCtx.state !== 'running' || soundLevel === 'off') return;
    while (nextStepTime < audioCtx.currentTime + 0.18) {
      scheduleStep(currentStep, nextStepTime);
      nextStepTime += STEP_DUR;
      currentStep = (currentStep + 1) % 64;
    }
  }, 60);

  notifyListeners();
};

const stopSequencer = () => {
  isPlaying = false;
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
  notifyListeners();
};

// =========================================================================
// PUBLIC API: SOUND LEVEL (OFF | LOW | HIGH) & UNLOCKING
// =========================================================================

export const setSoundLevel = (newLevel) => {
  if (newLevel !== 'off' && newLevel !== 'low' && newLevel !== 'high') return soundLevel;

  soundLevel = newLevel;
  isAudioMuted = newLevel === 'off';

  try {
    window.localStorage.setItem(STORAGE_KEY, newLevel);
  } catch (e) {}

  const ctx = ensureAudioGraph();
  const targetGain = VOLUME_MAP[newLevel];

  if (ctx) {
    if (newLevel !== 'off') {
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          startSequencer();
          notifyListeners();
        }).catch(() => {});
      } else {
        startSequencer();
      }
      if (masterGain) {
        masterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.12);
      }
      playTacticalClick();
    } else {
      if (masterGain) {
        masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      }
      stopSequencer();
    }
  }

  notifyListeners();
  return soundLevel;
};

// Global gesture unlocker so default 'low' level fades in seamlessly on first user gesture
export const unlockAudio = () => {
  const ctx = ensureAudioGraph();
  if (!ctx) return;

  if (soundLevel !== 'off') {
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        if (masterGain) {
          masterGain.gain.setTargetAtTime(VOLUME_MAP[soundLevel], ctx.currentTime, 0.2);
        }
        startSequencer();
        notifyListeners();
      }).catch(() => {});
    } else {
      if (masterGain) {
        masterGain.gain.setTargetAtTime(VOLUME_MAP[soundLevel], ctx.currentTime, 0.2);
      }
      startSequencer();
    }
  }
};

// Auto-unlock on first user interaction anywhere on the page
if (typeof window !== 'undefined') {
  const gestureEvents = ['click', 'touchstart', 'pointerdown', 'keydown'];
  const onFirstInteraction = () => {
    unlockAudio();
    gestureEvents.forEach((evt) => {
      window.removeEventListener(evt, onFirstInteraction);
    });
  };
  gestureEvents.forEach((evt) => {
    window.addEventListener(evt, onFirstInteraction, { once: true, passive: true });
  });
}

// Legacy mute helpers preserved for compatibility
export const isMuted = () => isAudioMuted;

export const setMuted = (muted) => {
  setSoundLevel(muted ? 'off' : 'low');
  return isAudioMuted;
};

export const toggleAudio = () => {
  if (soundLevel === 'off') {
    setSoundLevel('low');
  } else if (soundLevel === 'low') {
    setSoundLevel('high');
  } else {
    setSoundLevel('off');
  }
  return !isAudioMuted;
};

// =========================================================================
// PORTFOLIO TACTILE TOUCH SOUNDS (Subtle Haptic Feedback)
// =========================================================================

export const playTacticalClick = () => {
  if (isAudioMuted) return;
  const ctx = ensureAudioGraph();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const scale = soundLevel === 'high' ? 1.4 : 0.7;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(640, now);
  osc.frequency.exponentialRampToValueAtTime(180, now + 0.03);

  gain.gain.setValueAtTime(0.03 * scale, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.035);
};

export const playTouchSelect = () => {
  if (isAudioMuted) return;
  const ctx = ensureAudioGraph();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const scale = soundLevel === 'high' ? 1.4 : 0.7;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(580, now);
  osc.frequency.exponentialRampToValueAtTime(780, now + 0.04);

  gain.gain.setValueAtTime(0.02 * scale, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.045);
};

export const playTelemetryBlip = () => {
  playTouchSelect();
};

export const playRadioBeep = () => {
  playTacticalClick();
};

// Backwards-compatible stubs for retired racing components
export const playRealF1EngineSound = () => {};
export const playEngineRev = () => {};
export const playF1LaunchRoar = () => {};
export const stopRealF1EngineSound = () => {};
