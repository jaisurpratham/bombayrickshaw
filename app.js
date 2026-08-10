/**
 * Bombay Rickshaw - Music Player
 * Vanilla JS implementation
 */

// ==========================================
// 1. DOM Elements & Initial State
// ==========================================
const $ = (id) => document.getElementById(id);

const el = {
  player: $('player'),
  title: $('title'),
  artist: $('artist'),
  seek: $('seek'),
  seekFill: $('seekFill'),
  seekKnob: $('seekKnob'),
  tCur: $('tCur'),
  tDur: $('tDur'),
  trackNum: $('trackNum'),
  play: $('play'),
  prev: $('prev'),
  next: $('next'),
  shuffle: $('shuffle'),
  listBtn: $('listBtn'),
  list: $('list'),
  listItems: $('listItems'),
  clock: $('clock'),
  bumperText: $('bumperText'),
  bumperNext: $('bumperNext'),
  meterDown: $('meterDown'),
  hiredLed: $('hiredLed'),
  stopLed: $('stopLed'),
  logo: document.querySelector('.logo'),
};

const state = {
  tracks: [],
  order: [],
  pos: 0,
  shuffle: false,
  ready: false,
  playing: false,
  started: false,
  scrubbing: false,
  volumeBeforeDuck: 100
};

let yt = null;
let ambientYt = null;
let startupYt = null;
let meterYt = null;
let bgLayers = [];
let bgIndex = 0;

// ==========================================
// 2. Helpers
// ==========================================
const fmt = (seconds) => {
  if (isNaN(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const padTrack = (n) => n.toString().padStart(2, '0');

const shuffleArray = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const buildOrder = () => {
  if (!state.tracks || state.tracks.length === 0) return [];
  const indices = state.tracks.map((_, i) => i);
  return state.shuffle ? shuffleArray(indices) : indices;
};

const currentTrack = () => state.tracks[state.order[state.pos]] || null;

// ==========================================
// 3. Track Rendering & UI Updates
// ==========================================
const renderTrack = () => {
  const track = currentTrack();
  if (!track) return;

  // Crossfade effect
  el.player.classList.add('is-swapping');
  setTimeout(() => {
    el.title.textContent = track.title || "Unknown Title";
    el.artist.textContent = track.artist || "Unknown Artist";
    el.trackNum.textContent = padTrack(state.pos + 1);
    
    if (state.started) {
      document.title = `▶ ${track.title} — रिक्शा वाला`;
    }
    
    // Highlight current track in playlist
    const currentIdx = state.order[state.pos];
    const items = el.listItems.querySelectorAll('li');
    items.forEach((li, idx) => {
      li.classList.toggle('is-current', idx === currentIdx);
    });
    
    // Scroll into view if playlist is open
    const activeLi = el.listItems.children[currentIdx];
    if (activeLi && el.list.classList.contains('is-open')) {
      activeLi.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    
    el.player.classList.remove('is-swapping');
  }, 40);
};

const renderList = () => {
  el.listItems.innerHTML = '';
  state.tracks.forEach((track, i) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <button class="playlist-btn" data-index="${i}">
        <span class="pl-num">${padTrack(i + 1)}</span>
        <div class="pl-info">
          <span class="pl-title">${track.title}</span>
          <span class="pl-artist">${track.artist}</span>
        </div>
      </button>
    `;
    li.querySelector('button').addEventListener('click', () => {
      // Find where this track is in the current order
      const newPos = state.order.indexOf(i);
      if (newPos !== -1) go(newPos);
      el.list.classList.remove('is-open');
    });
    el.listItems.appendChild(li);
  });
};

const renderPlaying = (isPlaying) => {
  state.playing = isPlaying;
  el.player.classList.toggle('is-playing', isPlaying);
  el.play.setAttribute('aria-label', isPlaying ? "Pause" : "Play");
  
  if (isPlaying && !state.started) {
    state.started = true;
    document.title = `▶ ${currentTrack().title} — रिक्शा वाला`;
  }
};

// ==========================================
// 4. Background Rotation
// ==========================================
const rotateBackground = (toIndex) => {
  if (bgLayers.length === 0) {
    bgLayers = [...document.querySelectorAll('.bg__layer')];
  }
  if (bgLayers.length === 0) return;
  
  bgLayers.forEach(layer => layer.classList.remove('is-active'));
  bgIndex = toIndex !== undefined ? toIndex : (bgIndex + 1) % bgLayers.length;
  if (bgLayers[bgIndex]) {
    bgLayers[bgIndex].classList.add('is-active');
  }
};

const deferSecondBackground = () => {
  if (bgLayers.length === 0) {
    bgLayers = [...document.querySelectorAll('.bg__layer')];
  }
  bgLayers.forEach((layer, i) => {
    if (i > 0) layer.classList.add('is-armed');
  });
};

// ==========================================
// 5. Playback Controls
// ==========================================
const go = (newPos) => {
  if (!state.order.length) return;
  const n = state.order.length;
  state.pos = ((newPos % n) + n) % n;
  renderTrack();
  rotateBackground();
  
  const track = currentTrack();
  if (yt && state.ready && track) {
    state.started = true;
    yt.loadVideoById(track.id || track.videoId);
  }
};

const toggle = () => {
  if (!yt || !state.ready) return;

  // Start ambient track independently and leave it running
  if (ambientYt && typeof ambientYt.playVideo === 'function') {
    if (ambientYt.getPlayerState() !== YT.PlayerState.PLAYING) {
      ambientYt.playVideo();
    }
  }

  if (state.playing) {
    yt.pauseVideo();
  } else {
    if (!state.started) {
      go(state.pos); // Load and play if not started yet
    } else {
      yt.playVideo();
    }
  }
};

const next = () => go(state.pos + 1);

const prev = () => {
  if (yt && yt.getCurrentTime() > 3) {
    yt.seekTo(0);
  } else {
    go(state.pos - 1);
  }
};

// ==========================================
// 6. Progress Loop & Seeking
// ==========================================
const poll = { time: 0, real: 0, dur: 1 };
let lastSec = -1;
let lastDur = -1;

const samplePlayer = () => {
  if (!yt || !state.ready) return;
  
  try {
    const t = yt.getCurrentTime();
    const d = yt.getDuration();
    
    if (t !== poll.time && !state.scrubbing) {
      poll.time = t;
      poll.real = performance.now();
    }
    
    if (d > 0 && d !== poll.dur) {
      poll.dur = d;
      const dSec = Math.floor(d);
      if (dSec !== lastDur) {
        lastDur = dSec;
        if (el.tDur) el.tDur.textContent = fmt(dSec);
      }
    }
  } catch (e) {
    // YT Player not fully ready, ignore
  }
};

const paintProgress = (now) => {
  if (!state.scrubbing && el.seek) {
    let est = poll.time;
    if (state.playing && poll.time > 0) {
      est = poll.time + (now - poll.real) / 1000;
    }
    
    let frac = est / poll.dur;
    if (frac > 1) frac = 1;
    if (frac < 0) frac = 0;
    if (isNaN(frac)) frac = 0;
    
    if (el.seekFill) el.seekFill.style.transform = `scaleX(${frac})`;
    if (el.seekKnob) el.seekKnob.style.transform = `translate(-50%, -50%) translateX(${frac * el.seek.offsetWidth}px)`;
    
    const s = Math.floor(est);
    if (s !== lastSec && el.tCur) {
      lastSec = s;
      el.tCur.textContent = fmt(s);
    }
  }
  requestAnimationFrame(paintProgress);
};

// Seek handling
const setupSeek = () => {
  if (!el.seek) return;
  
  let rect = null;
  
  const setSeekFrac = (e) => {
    if (!rect) return;
    let x = e.clientX - rect.left;
    let frac = x / rect.width;
    if (frac < 0) frac = 0;
    if (frac > 1) frac = 1;
    
    if (el.seekFill) el.seekFill.style.transform = `scaleX(${frac})`;
    if (el.seekKnob) el.seekKnob.style.transform = `translate(-50%, -50%) translateX(${frac * rect.width}px)`;
    
    const s = Math.floor(frac * poll.dur);
    if (s !== lastSec && el.tCur) {
      lastSec = s;
      el.tCur.textContent = fmt(s);
    }
    return frac;
  };

  el.seek.addEventListener('pointerdown', (e) => {
    if (!yt || !state.ready) return;
    state.scrubbing = true;
    rect = el.seek.getBoundingClientRect();
    el.seek.setPointerCapture(e.pointerId);
    setSeekFrac(e);
  });

  el.seek.addEventListener('pointermove', (e) => {
    if (state.scrubbing) {
      setSeekFrac(e);
    }
  });

  el.seek.addEventListener('pointerup', (e) => {
    if (state.scrubbing) {
      const frac = setSeekFrac(e);
      state.scrubbing = false;
      el.seek.releasePointerCapture(e.pointerId);
      if (yt && poll.dur > 0) {
        const newTime = frac * poll.dur;
        yt.seekTo(newTime, true);
        poll.time = newTime;
        poll.real = performance.now();
      }
    }
  });
};

// ==========================================
// 7. Keyboard & Event Listeners
// ==========================================
const setupControls = () => {
  if (el.play) el.play.addEventListener('click', toggle);
  if (el.prev) el.prev.addEventListener('click', prev);
  if (el.next) el.next.addEventListener('click', next);
  if (el.meterDown) el.meterDown.addEventListener('click', playMeterDown);
  
  if (el.shuffle) {
    el.shuffle.addEventListener('click', () => {
      state.shuffle = !state.shuffle;
      el.shuffle.classList.toggle('is-on', state.shuffle);
      // Rebuild order, but keep current track playing
      const current = currentTrack();
      state.order = buildOrder();
      if (current) {
        const newIdx = state.tracks.findIndex(t => t.id === current.id || t.videoId === current.videoId);
        state.pos = state.order.indexOf(newIdx);
      } else {
        state.pos = 0;
      }
      renderTrack();
      renderList();
    });
  }
  
  if (el.listBtn) {
    el.listBtn.addEventListener('click', () => {
      if (el.list) el.list.classList.toggle('is-open');
    });
  }

  // Bumper Next
  if (el.bumperNext) el.bumperNext.addEventListener('click', nextBumper);

  // Keyboard
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    
    switch (e.key) {
      case ' ':
      case 'k':
      case 'K':
        e.preventDefault();
        toggle();
        break;
      case 'n':
      case 'N':
        next();
        break;
      case 'p':
      case 'P':
        prev();
        break;
      case 'h':
      case 'H':
        playMeterDown();
        break;
      case 'ArrowRight':
        if (!state.scrubbing && yt && state.ready) {
          yt.seekTo(yt.getCurrentTime() + 5, true);
        }
        break;
      case 'ArrowLeft':
        if (!state.scrubbing && yt && state.ready) {
          yt.seekTo(yt.getCurrentTime() - 5, true);
        }
        break;
    }
  });
};

// ==========================================
// 8. Meter Down Sound
// ==========================================
let meterDownTimeout = null;

const playMeterDown = () => {
  if (!meterYt || typeof meterYt.playVideo !== 'function') return;

  if (meterDownTimeout) clearTimeout(meterDownTimeout);
  
  // Duck main music for effect
  if (yt && state.playing) {
    try {
      state.volumeBeforeDuck = yt.getVolume() || 100;
      yt.setVolume(30);
    } catch(e) {}
  }

  meterYt.seekTo(0, true);
  meterYt.playVideo();
  
  if (el.meterDown) {
    el.meterDown.classList.add('is-blaring');
    setTimeout(() => el.meterDown.classList.remove('is-blaring'), 400);
  }
  if (el.logo) {
    el.logo.classList.add('is-shaking');
    setTimeout(() => el.logo.classList.remove('is-shaking'), 720);
  }

  meterDownTimeout = setTimeout(() => {
    if (typeof meterYt.pauseVideo === 'function') meterYt.pauseVideo();
    // Restore music
    if (yt && state.playing) {
      try {
        yt.setVolume(state.volumeBeforeDuck);
      } catch(e) {}
    }
  }, 4000);
};

// ==========================================
// 9. Bumper Quotes
// ==========================================
const BUMPER_LINES = [
  'नहीं जाएगा',
  'मीटर से चलेगा',
  'बुरी नज़र वाले तेरा मुँह काला',
  'माँ का आशीर्वाद',
  'चलो बॉम्बे!',
  'सवारी बैठ जाओ',
  'ट्रैफिक है भाई',
  'शॉर्ट कट से चलते हैं',
  'बारिश में भाड़ा डबल',
  'गाड़ी पुरानी, दिल जवान',
  'जय गणेश',
  'माता रानी की जय',
  'सपनों की नगरी, मुंबई',
  'ये मुंबई है मेरी जान',
  'रफ़्तार से नहीं, सलामत से जाओ',
  'मेरी गाड़ी, मेरे नियम',
  'सब्र का फल मीठा होता है',
];

let bumperOrder = [];
let bumperPos = 0;

const nextBumper = () => {
  if (bumperOrder.length === 0) {
    bumperOrder = shuffleArray(BUMPER_LINES.map((_, i) => i));
  }
  
  if (el.bumperText) {
    // quick fade out/in effect
    el.bumperText.style.opacity = 0;
    setTimeout(() => {
      el.bumperText.textContent = BUMPER_LINES[bumperOrder[bumperPos]];
      el.bumperText.style.opacity = 1;
      bumperPos = (bumperPos + 1) % bumperOrder.length;
    }, 300);
  }
};

// ==========================================
// 10. Clock & Presence
// ==========================================
const updateClock = () => {
  if (!el.clock) return;
  const now = new Date();
  let h = now.getHours();
  const m = now.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'pm' : 'am';
  h = h % 12;
  h = h ? h : 12;
  el.clock.textContent = `${h}:${m} ${ampm}`;
};

// ==========================================
// 11. YouTube IFrame API Initialization
// ==========================================
window.onYouTubeIframeAPIReady = () => {
  const track = currentTrack();
  yt = new YT.Player('yt-player', {
    height: '200',
    width: '200',
    videoId: track ? (track.id || track.videoId) : '',
    playerVars: { 
      playsinline: 1, 
      controls: 0, 
      disablekb: 1, 
      modestbranding: 1, 
      rel: 0,
      origin: window.location.origin
    },
    events: {
      onReady: () => { 
        state.ready = true; 
        if (el.play) el.play.disabled = false; 
      },
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.PLAYING) {
          renderPlaying(true);
        } else if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.BUFFERING) {
          renderPlaying(e.data === YT.PlayerState.BUFFERING && state.playing);
        } else if (e.data === YT.PlayerState.ENDED) {
          go(state.pos + 1);
        }
      },
      onError: (e) => { 
        console.warn("YouTube Player Error - Skipping Track. Error Code:", e.data);
        if (state.started) {
          setTimeout(() => go(state.pos + 1), 1000);
        }
      }
    }
  });

  ambientYt = new YT.Player('yt-ambient', {
    height: '200',
    width: '200',
    videoId: 'BO533LAp9HQ',
    playerVars: { 
      playsinline: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, origin: window.location.origin 
    },
    events: {
      onReady: (e) => {
        e.target.setVolume(50); // Bumped to 50%
        if (state.playing) {
          e.target.playVideo();
        }
      },
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.ENDED) {
          e.target.seekTo(0);
          e.target.playVideo();
        }
      },
      onError: (e) => {
        console.warn("Ambient Player Error:", e.data);
      }
    }
  });

  startupYt = new YT.Player('yt-startup', {
    height: '200',
    width: '200',
    videoId: 'jn1nDOXYjM0',
    playerVars: { 
      playsinline: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, origin: window.location.origin 
    },
    events: {
      onReady: (e) => {
        e.target.setVolume(80);
      }
    }
  });

  meterYt = new YT.Player('yt-meter', {
    height: '200',
    width: '200',
    videoId: 'OqbnVgbrOlE',
    playerVars: { 
      playsinline: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, origin: window.location.origin 
    },
    events: {
      onReady: (e) => {
        e.target.setVolume(100);
      }
    }
  });

  // Play startup sound on first interaction
  let startupPlayed = false;
  document.addEventListener('click', () => {
    if (!startupPlayed && startupYt && typeof startupYt.playVideo === 'function') {
      startupPlayed = true;
      startupYt.playVideo();
      // Stop it after 10 seconds
      setTimeout(() => {
        if (typeof startupYt.pauseVideo === 'function') {
          startupYt.pauseVideo();
        }
      }, 10000);
    }
  }, { once: true });
  
  setInterval(samplePlayer, 250);
  requestAnimationFrame(paintProgress);
};

// ==========================================
// 12. Main Init
// ==========================================
(async function init() {
  try {
    // Attempt to load tracks
    const res = await fetch('/tracks.json');
    if (!res.ok) throw new Error("Failed to load tracks.json");
    state.tracks = await res.json();
  } catch (e) {
    console.error("Using fallback tracks due to fetch error:", e);
    // Fallback if no server is running
    state.tracks = [
      { title: "Demo Track 1", artist: "Artist A", id: "dQw4w9WgXcQ" },
      { title: "Demo Track 2", artist: "Artist B", id: "jNQXAC9IVRw" }
    ];
  }

  state.order = buildOrder();
  
  renderList();
  renderTrack();
  rotateBackground(0);
  deferSecondBackground();
  
  setupSeek();
  setupControls();
  
  // Start clock & bumper rotators
  updateClock();
  setInterval(updateClock, 15000);
  
  nextBumper();
  setInterval(nextBumper, 12000);
  
  if (el.shuffle) el.shuffle.classList.toggle('is-on', state.shuffle);
  if (el.play) el.play.disabled = true; // Disabled until YT ready

  // Load YouTube API Script
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.append(s);
})();
