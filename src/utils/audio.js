// Portfolio Theme Song & Tactile Sound Engine (OFF / LOW / HIGH)
// Plays studio Dark Synthwave theme (/theme-song.mp3) with smooth volume ramping

const STORAGE_KEY = 'ayush_portfolio_sound_level';
const THEME_SRC = '/theme-song.mp3';

const VOLUME_MAP = {
  off: 0,
  low: 0.22,
  high: 0.75,
};

let audioCtx = null;
let themeAudio = null;
let fadeInterval = null;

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
let isTrackPlaying = false;

// Pub/Sub listeners for React UI sync
const listeners = new Set();

export const getSoundLevel = () => soundLevel;

export const getAudioState = () => ({
  level: soundLevel,
  isPlaying: isTrackPlaying && soundLevel !== 'off',
  needsInteraction: soundLevel !== 'off' && !isTrackPlaying,
});

const notifyListeners = () => {
  const snapshot = getAudioState();
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch (e) {}
  });
};

export const subscribeAudioState = (listener) => {
  listeners.add(listener);
  listener(getAudioState());
  return () => listeners.delete(listener);
};

// Initialize HTMLAudioElement for the Theme Song
const ensureThemeAudio = () => {
  if (typeof window === 'undefined') return null;

  if (!themeAudio) {
    themeAudio = new Audio(THEME_SRC);
    themeAudio.loop = true;
    themeAudio.preload = 'auto';
    themeAudio.volume = 0;

    themeAudio.addEventListener('play', () => {
      isTrackPlaying = true;
      notifyListeners();
    });
    themeAudio.addEventListener('playing', () => {
      isTrackPlaying = true;
      notifyListeners();
    });
    themeAudio.addEventListener('pause', () => {
      isTrackPlaying = false;
      notifyListeners();
    });
    themeAudio.addEventListener('ended', () => {
      isTrackPlaying = false;
      notifyListeners();
    });
  }

  return themeAudio;
};

// Smooth volume ramp to avoid clicks or abrupt jumps
const fadeVolumeTo = (targetVolume, pauseOnZero = false) => {
  const audio = ensureThemeAudio();
  if (!audio) return;

  if (fadeInterval) {
    clearInterval(fadeInterval);
    fadeInterval = null;
  }

  const startVol = audio.volume;
  const diff = targetVolume - startVol;
  if (Math.abs(diff) < 0.01) {
    audio.volume = targetVolume;
    if (pauseOnZero && targetVolume === 0 && !audio.paused) {
      audio.pause();
    }
    return;
  }

  const steps = 12;
  let step = 0;
  fadeInterval = setInterval(() => {
    step += 1;
    const progress = step / steps;
    const nextVol = Math.min(1, Math.max(0, startVol + diff * progress));
    audio.volume = nextVol;

    if (step >= steps) {
      clearInterval(fadeInterval);
      fadeInterval = null;
      audio.volume = targetVolume;
      if (pauseOnZero && targetVolume === 0 && !audio.paused) {
        audio.pause();
      }
    }
  }, 25);
};

// Lazy Web Audio Context for crisp micro UI click feedback
const ensureAudioContext = () => {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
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

  const audio = ensureThemeAudio();
  const targetVol = VOLUME_MAP[newLevel];

  if (audio) {
    if (newLevel !== 'off') {
      audio.muted = false;
      if (audio.paused) {
        audio.volume = Math.min(audio.volume, 0.05);
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              isTrackPlaying = true;
              fadeVolumeTo(targetVol, false);
              notifyListeners();
            })
            .catch(() => {
              notifyListeners();
            });
        }
      } else {
        fadeVolumeTo(targetVol, false);
      }
      playTacticalClick();
    } else {
      fadeVolumeTo(0, true);
    }
  }

  notifyListeners();
  return soundLevel;
};

// Global gesture unlocker so default 'low' theme song starts seamlessly on first interaction
export const unlockAudio = () => {
  ensureAudioContext();
  const audio = ensureThemeAudio();
  if (!audio || soundLevel === 'off') return;

  if (audio.paused) {
    audio.muted = false;
    audio.volume = 0.02;
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          isTrackPlaying = true;
          fadeVolumeTo(VOLUME_MAP[soundLevel], false);
          notifyListeners();
        })
        .catch(() => {
          notifyListeners();
        });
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
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const scale = soundLevel === 'high' ? 1.3 : 0.7;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(640, now);
  osc.frequency.exponentialRampToValueAtTime(180, now + 0.03);

  gain.gain.setValueAtTime(0.025 * scale, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.035);
};

export const playTouchSelect = () => {
  if (isAudioMuted) return;
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const scale = soundLevel === 'high' ? 1.3 : 0.7;

  osc.type = 'sine';
  osc.frequency.setValueAtTime(580, now);
  osc.frequency.exponentialRampToValueAtTime(780, now + 0.04);

  gain.gain.setValueAtTime(0.018 * scale, now);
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
