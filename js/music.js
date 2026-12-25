(function () {
  'use strict';

  const STORAGE_KEY = 'snow-into-tree:music';
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  const TAU = Math.PI * 2;

  const MAJOR_CHORDS = [
    [0, 4, 7, 11, 14],
    [9, 12, 16, 19, 23],
    [5, 9, 12, 16, 19],
    [7, 11, 14, 19, 21],
    [4, 7, 11, 14, 18],
    [5, 9, 12, 16, 19],
    [2, 5, 9, 12, 16],
    [7, 11, 14, 17, 19]
  ];

  const MINOR_CHORDS = [
    [0, 3, 7, 10, 14],
    [8, 12, 15, 19, 22],
    [5, 8, 12, 15, 19],
    [7, 12, 14, 17, 19],
    [3, 7, 10, 14, 17],
    [8, 12, 15, 19, 22],
    [10, 14, 17, 21, 24],
    [7, 11, 14, 17, 19]
  ];

  const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
  const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

  const MOODS = {
    journey: { root: 48, chords: MAJOR_CHORDS, scale: MAJOR_SCALE, bpm: 76, beats: 3, bright: 0.52, level: 0.235 },
    galaxy: { root: 50, chords: MINOR_CHORDS, scale: MINOR_SCALE, bpm: 64, beats: 4, bright: 0.42, level: 0.270 },
    festive: { root: 48, chords: MAJOR_CHORDS, scale: MAJOR_SCALE, bpm: 82, beats: 3, bright: 0.78, level: 0.275 },
    quirky: { root: 52, chords: MAJOR_CHORDS, scale: [0, 2, 4, 5, 7, 9, 10, 12, 14, 16], bpm: 88, beats: 4, bright: 0.62, level: 0.255 },
    dreamy: { root: 53, chords: MAJOR_CHORDS, scale: MAJOR_SCALE, bpm: 70, beats: 3, bright: 0.64, level: 0.270 },
    wonder: { root: 55, chords: MAJOR_CHORDS, scale: PENTATONIC, bpm: 78, beats: 4, bright: 0.70, level: 0.265 }
  };

  const VIBE_TO_MOOD = { galaxy: 'galaxy', festive: 'festive', quirky: 'quirky', dreamy: 'dreamy', wonder: 'wonder' };

  class SnowMusicManager {
    constructor() {
      this.supported = !!AudioCtor;
      this.ctx = null;
      this.master = null;
      this.dry = null;
      this.reverb = null;
      this.reverbGain = null;
      this.compressor = null;
      this.noiseBuffer = null;
      this.interval = 0;
      this.nextBarTime = 0;
      this.barIndex = 0;
      this.running = false;
      this.started = false;
      this.hiddenPause = false;
      this.sceneMode = 'prelude';
      this.stage = 0;
      this.moodKey = 'journey';
      this.listeners = new Set();
      this.noiseCursor = 0;
      this.enabled = this._readPreference();

      document.addEventListener('visibilitychange', () => {
        if (!this.ctx || !this.enabled || !this.started) return;
        if (document.hidden) {
          this.hiddenPause = true;
          this._stopScheduler();
          if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
        } else if (this.hiddenPause) {
          this.hiddenPause = false;
          this._resumeAfterVisibility();
        }
      });
    }

    _readPreference() {
      try { return window.localStorage.getItem(STORAGE_KEY) !== 'off'; }
      catch (_) { return true; }
    }

    _writePreference() {
      try { window.localStorage.setItem(STORAGE_KEY, this.enabled ? 'on' : 'off'); } catch (_) {}
    }

    subscribe(fn) {
      this.listeners.add(fn);
      fn(this.getState());
      return () => this.listeners.delete(fn);
    }

    _emit() {
      const snapshot = this.getState();
      this.listeners.forEach(fn => { try { fn(snapshot); } catch (_) {} });
    }

    getState() {
      return { supported: this.supported, enabled: this.enabled, playing: !!(this.ctx && this.ctx.state === 'running' && this.running) };
    }

    _mood() { return MOODS[this.moodKey] || MOODS.journey; }

    _masterLevel() {
      const mood = this._mood();
      if (this.sceneMode === 'prelude') return 0.185;
      if (this.sceneMode === 'reveal') return 0.305;
      return mood.level;
    }

    _ensureContext() {
      if (!this.supported) return null;
      if (this.ctx) return this.ctx;
      const ctx = new AudioCtor({ latencyHint: 'interactive' });
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = 0.0001;
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -20;
      this.compressor.knee.value = 22;
      this.compressor.ratio.value = 3;
      this.compressor.attack.value = 0.02;
      this.compressor.release.value = 0.35;
      this.master.connect(this.compressor);
      this.compressor.connect(ctx.destination);

      this.dry = ctx.createGain();
      this.dry.gain.value = 0.86;
      this.dry.connect(this.master);

      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this._makeImpulse(3.1, 2.7);
      this.reverbGain = ctx.createGain();
      this.reverbGain.gain.value = 0.50;
      this.reverb.connect(this.reverbGain);
      this.reverbGain.connect(this.master);

      this.noiseBuffer = this._makeNoiseBuffer(2);
      return ctx;
    }

    _makeImpulse(seconds, decay) {
      const ctx = this.ctx;
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
      let rng = 0x5f3759df;
      const rand = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296 * 2 - 1; };
      for (let c = 0; c < 2; c++) {
        const data = buffer.getChannelData(c);
        let smooth = 0;
        for (let i = 0; i < length; i++) {
          const p = i / length;
          const white = rand();
          smooth = smooth * 0.62 + white * 0.38;
          const early = (i < ctx.sampleRate * 0.08) ? 1 : 0.72;
          data[i] = (white * 0.38 + smooth * 0.62) * Math.pow(1 - p, decay) * early;
        }
      }
      return buffer;
    }

    _makeNoiseBuffer(seconds) {
      const ctx = this.ctx;
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let rng = 0x1234abcd;
      for (let i = 0; i < length; i++) {
        rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
        data[i] = rng / 2147483648 - 1;
      }
      return buffer;
    }

    _midi(note) { return 440 * Math.pow(2, (note - 69) / 12); }

    _panNode(value) {
      const ctx = this.ctx;
      if (ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, value || 0));
        return p;
      }
      const g = ctx.createGain();
      g.gain.value = 1;
      return g;
    }

    _route(node, wet) {
      node.connect(this.dry);
      const w = wet == null ? 0.4 : wet;
      if (w > 0) {
        const send = this.ctx.createGain();
        send.gain.value = w;
        node.connect(send);
        send.connect(this.reverb);
      }
    }

    _fadeMaster(target, duration) {
      if (!this.ctx || !this.master) return;
      const now = this.ctx.currentTime;
      const current = Math.max(0.0001, this.master.gain.value);
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(current, now);
      this.master.gain.exponentialRampToValueAtTime(Math.max(0.0001, target), now + Math.max(0.03, duration));
    }

    _startPlayback() {
      if (!this.enabled || !this.supported) return;
      const ctx = this._ensureContext();
      if (!ctx) return;
      const begin = () => {
        if (!this.enabled || document.hidden) return;
        this.started = true;
        this.running = true;
        this.hiddenPause = false;
        this.nextBarTime = ctx.currentTime + 0.12;
        this._startScheduler();
        this._fadeMaster(this._masterLevel(), 0.55);
        this._emit();
      };
      if (ctx.state === 'running') begin();
      else ctx.resume().then(begin).catch(() => {});
    }

    _resumeAfterVisibility() {
      const ctx = this.ctx;
      if (!ctx) return;
      const begin = () => {
        if (!this.enabled || document.hidden) return;
        this.running = true;
        this.nextBarTime = ctx.currentTime + 0.10;
        this._startScheduler();
        this._fadeMaster(this._masterLevel(), 0.35);
        this._emit();
      };
      if (ctx.state === 'running') begin();
      else ctx.resume().then(begin).catch(() => {});
    }

    _stopPlayback(suspend) {
      this.running = false;
      this._stopScheduler();
      if (this.ctx && this.master) {
        this._fadeMaster(0.0001, 0.26);
        const ctx = this.ctx;
        window.setTimeout(() => {
          if (!this.enabled && suspend && ctx.state === 'running') ctx.suspend().catch(() => {});
        }, 320);
      }
      this._emit();
    }

    _startScheduler() {
      this._stopScheduler();
      this._tick();
      this.interval = window.setInterval(() => this._tick(), 70);
    }

    _stopScheduler() {
      if (this.interval) { window.clearInterval(this.interval); this.interval = 0; }
    }

    _tick() {
      const ctx = this.ctx;
      if (!ctx || !this.running || !this.enabled || ctx.state !== 'running') return;
      const horizon = ctx.currentTime + 0.46;
      if (this.nextBarTime < ctx.currentTime - 0.25) this.nextBarTime = ctx.currentTime + 0.08;
      let guard = 0;
      while (this.nextBarTime < horizon && guard++ < 4) {
        this._scheduleBar(this.barIndex, this.nextBarTime);
        const mood = this._mood();
        this.nextBarTime += (60 / mood.bpm) * mood.beats;
        this.barIndex++;
      }
    }

    // ————————————————————————————————————————
    // Public controls used by the page
    // ————————————————————————————————————————
    unlock() {
      if (this.enabled && !this.started) this._startPlayback();
      else if (this.enabled && this.ctx && this.ctx.state === 'suspended' && !this.hiddenPause) this._startPlayback();
    }

    toggle() {
      if (!this.supported) return false;
      this.enabled = !this.enabled;
      this._writePreference();
      if (this.enabled) this._startPlayback();
      else this._stopPlayback(true);
      return this.enabled;
    }

    enterJourney(stage) {
      this.sceneMode = 'journey';
      this.stage = Math.max(0, stage || 0);
      this.moodKey = 'journey';
      this.barIndex = 0;
      if (this.enabled) {
        if (!this.started || !this.running) this._startPlayback();
        else this._fadeMaster(this._masterLevel(), 0.55);
      }
      this._emit();
    }

    setStage(stage) {
      this.stage = Math.max(0, stage || 0);
      if (this.sceneMode === 'journey') this._fadeMaster(this._masterLevel(), 0.5);
    }

    setReveal(vibeId) {
      this.sceneMode = 'reveal';
      this.moodKey = VIBE_TO_MOOD[vibeId] || 'journey';
      this.barIndex = 0;
      if (!this.enabled) return;
      if (!this.started || !this.running) this._startPlayback();
      const ctx = this.ctx;
      if (!ctx) return;
      this._fadeMaster(this._masterLevel(), 0.35);
      const now = ctx.currentTime + 0.05;
      this._playRevealSequence(now);
    }

    setFinale(vibeId) {
      this.sceneMode = 'finale';
      this.moodKey = VIBE_TO_MOOD[vibeId] || 'journey';
      this.barIndex = 0;
      if (this.enabled) {
        if (!this.started || !this.running) this._startPlayback();
        else this._fadeMaster(this._masterLevel(), 0.6);
      }
      this._emit();
    }

    restoreFinale(vibeId) {
      this.sceneMode = 'finale';
      this.moodKey = VIBE_TO_MOOD[vibeId] || 'journey';
      this.barIndex = 0;
      this._emit();
    }

    restart() {
      this.enterJourney(0);
    }

    // ————————————————————————————————————————
    // One-shot interaction voices
    // ————————————————————————————————————————
    sfxSelect(index) {
      if (!this.enabled) return;
      if (!this.started || !this.running) this._startPlayback();
      const ctx = this.ctx;
      if (!ctx) return;
      const when = ctx.currentTime + 0.025;
      const base = 72 + [0, 2, 4, 5, 7][index % 5];
      [0, 4, 7, 12].forEach((off, i) => this._bell(when + i * 0.055, base + off, 0.022 - i * 0.0015, -0.25 + i * 0.18, 1.15, 0.58));
      this._pluck(when, base - 12, 0.55, 0.025, { type: 'triangle', cutoff: 1700, pan: 0, wet: 0.35 });
    }

    sfxWish() {
      if (!this.enabled || !this.ctx || !this.running) return;
      const ctx = this.ctx, mood = this._mood(), now = ctx.currentTime + 0.02;
      const notes = [4, 2, 5, 3];
      notes.forEach((n, i) => {
        const deg = n + Math.floor(Math.random() * 3);
        const midi = mood.root + 36 + mood.scale[deg % mood.scale.length];
        this._bell(now + i * 0.065, midi, 0.018, (i % 2 ? 0.35 : -0.35), 1.45, 0.85);
      });
    }

    _playRevealSequence(now) {
      const ctx = this.ctx, mood = this._mood(), root = mood.root, chord = mood.chords[0];
      this._pad(now, chord, 3.25, mood, 1.38, 0.55, 0.20);
      this._bass(now, root - 12, 3.0, 0.10, 0.42);
      this._riser(now, 1.75, 0.070);

      const rising = [0, 7, 12, 16, 19, 24, 28, 31, 36, 40, 43, 48];
      rising.forEach((semi, i) => {
        const t = now + 0.15 + i * 0.115;
        this._pluck(t, root + 12 + semi, 0.72, 0.020 + i * 0.0007, { type: i % 2 ? 'sine' : 'triangle', cutoff: 2300 + i * 110, pan: Math.sin(i * 1.4) * 0.48, wet: 0.72 });
        if (i % 2 === 0) this._bell(t + 0.03, root + 24 + semi, 0.019, Math.cos(i * 1.1) * 0.42, 1.65, 0.88);
      });

      // The white flash lands on a wide, luminous major ninth.
      const hit = now + 1.58;
      this._pad(hit, chord, 2.35, mood, 1.58, 0.16, 0.22);
      chord.slice(0, 5).forEach((n, i) => this._bell(hit + i * 0.045, root + 24 + n + (i > 2 ? 12 : 0), 0.030 - i * 0.002, -0.42 + i * 0.21, 2.8, 0.90));
    }

    // ————————————————————————————————————————
    // Arrangement
    // ————————————————————————————————————————
    _scheduleBar(bar, t0) {
      const mood = this._mood();
      const beat = 60 / mood.bpm;
      const len = beat * mood.beats;
      const chord = mood.chords[bar % mood.chords.length];

      if (this.sceneMode === 'prelude') this._arrangePrelude(t0, beat, len, bar, mood, chord);
      else if (this.sceneMode === 'journey') this._arrangeJourney(t0, beat, len, bar, mood, chord);
      else this._arrangeFinale(t0, beat, len, bar, mood, chord, this.moodKey, this.sceneMode === 'reveal');
    }

    _arrangePrelude(t0, beat, len, bar, mood, chord) {
      this._pad(t0, chord, len, mood, 0.76, 1.15, 0.16);
      this._bass(t0, mood.root + chord[0] - 12, len * 0.72, 0.044, 0.32);
      const patterns = [
        [[0.0, 1, 0.026], [1.75, 3, 0.021]],
        [[0.5, 2, 0.024], [2.0, 4, 0.020]],
        [[0.0, 4, 0.026], [1.25, 2, 0.019], [2.25, 3, 0.017]],
        [[0.75, 1, 0.022], [2.0, 3, 0.023]]
      ];
      patterns[bar % patterns.length].forEach(([b, ci, g]) => this._bell(t0 + b * beat, mood.root + 24 + chord[Math.min(ci, chord.length - 1)], g, -0.28 + (ci % 3) * 0.25, 3.2, 0.90));
      if (bar % 2 === 1) this._pluck(t0 + beat * 1.5, mood.root + 12 + chord[2], 1.45, 0.017, { type: 'sine', cutoff: 1600, pan: 0.18, wet: 0.78 });
    }

    _arrangeJourney(t0, beat, len, bar, mood, chord) {
      const stage = Math.max(0, Math.min(4, this.stage));
      const intensity = 0.88 + stage * 0.055;
      this._pad(t0, chord, len, mood, intensity, 0.92, 0.13 + stage * 0.012);
      this._bass(t0, mood.root + chord[0] - 12, len * 0.78, 0.052 + stage * 0.006, 0.18);
      const rootHigh = mood.root + 24 + chord[0];
      const half = beat * 0.5;

      if (stage === 0) {
        const pat = [0, 2, 1, 3, 2, 4, 3, 2];
        pat.forEach((ci, i) => this._pluck(t0 + i * half, mood.root + 12 + chord[ci], 0.72, 0.019, { type: 'sine', cutoff: 2450, pan: Math.sin(i * 1.1 + bar) * 0.34, wet: 0.78 }));
        this._bell(t0 + beat * 1.5, rootHigh + chord[2], 0.022, -0.20, 2.9, 0.90);
      } else if (stage === 1) {
        const pat = [0, 1, 2, 3, 4, 3, 2, 1];
        pat.forEach((ci, i) => this._pluck(t0 + i * half, mood.root + 12 + chord[ci], 0.62, 0.022, { type: 'triangle', cutoff: 1850, pan: -0.45 + i * 0.128, wet: 0.55 }));
        this._bell(t0 + beat * 0.5, rootHigh + chord[3], 0.021, 0.28, 2.4, 0.82);
        if (bar % 2 === 1) this._shaker(t0 + beat * 2.5, 0.010, 0.35);
      } else if (stage === 2) {
        const pat = [0, -1, 2, -1, 4, 3, -1, 1];
        pat.forEach((ci, i) => {
          if (ci < 0) return;
          this._pluck(t0 + i * half, mood.root + 12 + chord[ci], 0.95, 0.021, { type: 'sine', cutoff: 2800, pan: Math.sin(i * 1.55 + bar * 0.7) * 0.52, wet: 0.85 });
        });
        this._bell(t0 + beat * 0.5, rootHigh + chord[4], 0.022, -0.36, 2.7, 0.92);
        this._bell(t0 + beat * 2.5, rootHigh + chord[2] + 12, 0.015, 0.40, 2.4, 0.95);
      } else if (stage === 3) {
        this._stab(t0 + beat, chord, mood.root, 0.023, 0.55);
        this._stab(t0 + beat * 2, chord, mood.root, 0.020, 0.55);
        const pat = [[0.0, 0], [0.5, 2], [1.0, 1], [2.5, 3], [3.0, 2], [3.5, 4], [4.0, 3], [4.5, 1], [5.0, 2], [5.5, 4]];
        pat.forEach(([b, ci], i) => this._pluck(t0 + b * half, mood.root + 12 + chord[ci], 0.60, 0.018, { type: 'triangle', cutoff: 2050, pan: -0.35 + (i % 4) * 0.23, wet: 0.52 }));
        this._waltzBells(t0, beat, bar, mood, chord, 0.90);
        if (bar % 2 === 1) this._shaker(t0 + beat * 0.5, 0.012, -0.28);
      } else {
        const pat = [0, 2, 1, 3, 4, 3, 2, 1];
        pat.forEach((ci, i) => this._pluck(t0 + i * half, mood.root + 12 + chord[ci], 0.62, 0.021, { type: i % 2 ? 'triangle' : 'sine', cutoff: 2300 + i * 70, pan: Math.sin(i * 0.9 + bar) * 0.48, wet: 0.65 }));
        this._stab(t0 + beat, chord, mood.root, 0.022, 0.70);
        this._stab(t0 + beat * 2, chord, mood.root, 0.020, 0.70);
        this._waltzBells(t0, beat, bar, mood, chord, 0.98);
        [0.5, 1.5, 2.5].forEach((b, i) => this._shaker(t0 + b * beat, 0.014, i % 2 ? 0.34 : -0.34));
      }
    }

    _arrangeFinale(t0, beat, len, bar, mood, chord, vibe, reveal) {
      const boost = reveal ? 1.12 : 1;
      const half = beat * 0.5;
      const rootHigh = mood.root + 24 + chord[0];
      if (vibe === 'galaxy') {
        this._pad(t0, chord, len, mood, 1.06 * boost, 1.05, 0.18);
        this._bass(t0, mood.root + chord[0] - 12, len * 0.90, 0.078, 0.20);
        const pat = [0, -1, 2, -1, 4, -1, 3, -1];
        pat.forEach((ci, i) => { if (ci >= 0) this._pluck(t0 + i * half, mood.root + 12 + chord[ci], 1.15, 0.025, { type: 'sine', cutoff: 2900, pan: Math.sin(i * 1.47 + bar * 0.8) * 0.55, wet: 0.92 }); });
        this._fourBells(t0, beat, bar, mood, chord, 0.98, 3.25, 0.92);
        this._bell(t0 + beat * 3, rootHigh + chord[2] + 12, 0.014, 0.45, 3.5, 0.98);
      } else if (vibe === 'festive') {
        this._pad(t0, chord, len, mood, 0.96 * boost, 0.86, 0.17);
        this._bass(t0, mood.root + chord[0] - 12, beat * 1.6, 0.090, 0.14);
        this._stab(t0 + beat, chord, mood.root, 0.028, 0.55);
        this._stab(t0 + beat * 2, chord, mood.root, 0.025, 0.55);
        const pat = [0, 2, 4, 3, 1, 2];
        pat.forEach((ci, i) => this._pluck(t0 + i * half, mood.root + 12 + chord[ci], 0.55, 0.022, { type: 'triangle', cutoff: 2100, pan: -0.40 + i * 0.16, wet: 0.50 }));
        this._waltzBells(t0, beat, bar, mood, chord, 1.14, 2.35, 0.78);
        [0.5, 1.5, 2.5].forEach((b, i) => this._shaker(t0 + b * beat, 0.019, i % 2 ? 0.42 : -0.42));
      } else if (vibe === 'quirky') {
        this._pad(t0, chord, len, mood, 0.91 * boost, 0.78, 0.18);
        this._bass(t0, mood.root + chord[0] - 12, beat * 1.1, 0.078, 0.12);
        this._bass(t0 + beat * 2.5, mood.root + chord[0] - 5, beat * 0.65, 0.052, 0.12);
        const pat = [[0.0, 0], [0.55, 2], [1.25, 4], [1.72, 1], [2.5, 3], [3.12, 4], [3.5, 2], [3.72, 0]];
        pat.forEach(([b, ci], i) => this._pluck(t0 + b * beat, mood.root + 12 + chord[ci], 0.42, 0.026, { type: i % 3 === 0 ? 'sine' : 'triangle', cutoff: 2450, pan: (i % 2 ? 0.42 : -0.42), wet: 0.48 }));
        this._wood(t0 + beat * 1.0, 0.020, -0.30);
        this._wood(t0 + beat * 3.55, 0.017, 0.32);
        this._fourBells(t0, beat, bar, mood, chord, 0.88, 1.85, 0.72);
        if (bar % 3 === 2) this._bell(t0 + beat * 2.75, rootHigh + chord[4] + 12, 0.018, 0.46, 1.3, 0.80, 9);
      } else if (vibe === 'dreamy') {
        this._pad(t0, chord, len, mood, 1.08 * boost, 1.10, 0.20);
        this._bass(t0, mood.root + chord[0] - 12, len * 0.78, 0.064, 0.22);
        const pat = [0, 1, 2, 4, 3, 2];
        pat.forEach((ci, i) => this._pluck(t0 + i * half, mood.root + 12 + chord[ci], 0.88, 0.024, { type: 'sine', cutoff: 2600, pan: Math.sin(i * 1.25 + bar * 0.6) * 0.46, wet: 0.86 }));
        this._waltzBells(t0, beat, bar, mood, chord, 1.02, 2.85, 0.94);
        [0.5, 1.5, 2.5].forEach((b, i) => this._shaker(t0 + b * beat, 0.009, i % 2 ? 0.38 : -0.38));
      } else {
        // Free wonder: flowing major-pentatonic arpeggios and a light comet trail.
        this._pad(t0, chord, len, mood, 1.04 * boost, 0.98, 0.18);
        this._bass(t0, mood.root + chord[0] - 12, len * 0.82, 0.080, 0.15);
        const pat = [0, 2, 1, 3, 4, 3, 2, 1];
        pat.forEach((ci, i) => this._pluck(t0 + i * half, mood.root + 12 + chord[ci], 0.62, 0.024, { type: i % 2 ? 'triangle' : 'sine', cutoff: 2300 + i * 75, pan: Math.sin(i * 0.84 + bar * 0.55) * 0.52, wet: 0.66 }));
        this._fourBells(t0, beat, bar, mood, chord, 1.00, 2.35, 0.82);
        [0.5, 1.5, 2.5, 3.5].forEach((b, i) => this._shaker(t0 + b * beat, 0.015, i % 2 ? 0.40 : -0.40));
        this._pluck(t0 + beat * 3.25, mood.root + 36 + mood.scale[(bar * 2 + 3) % mood.scale.length], 0.95, 0.014, { type: 'sine', cutoff: 3100, pan: 0.55, wet: 0.95 });
      }
    }

    _waltzBells(t0, beat, bar, mood, chord, gainMul, dur, wet) {
      const patterns = [
        [[0.0, 0], [1.0, 3], [2.0, 2]],
        [[0.0, 2], [1.5, 4]],
        [[0.0, 4], [1.0, 2], [2.0, 1]],
        [[0.0, 1], [1.0, 3], [2.5, 2]],
        [[0.0, 3], [1.5, 1], [2.0, 4]],
        [[0.0, 2], [1.0, 4], [2.0, 3], [2.5, 1]],
        [[0.0, 0], [1.5, 2], [2.5, 4]],
        [[0.0, 4], [1.0, 3], [2.0, 2]]
      ];
      const pat = patterns[bar % patterns.length];
      pat.forEach(([b, ci], i) => {
        const note = mood.root + 24 + chord[Math.min(ci, chord.length - 1)] + (bar % 3 === 2 && i === pat.length - 1 ? 12 : 0);
        this._bell(t0 + b * beat, note, (0.029 - i * 0.002) * gainMul, -0.34 + ((ci + bar) % 4) * 0.23, dur || 2.35, wet == null ? 0.82 : wet);
      });
    }

    _fourBells(t0, beat, bar, mood, chord, gainMul, dur, wet) {
      const patterns = [
        [[0.0, 0], [1.5, 2], [2.5, 4], [3.0, 2]],
        [[0.0, 2], [1.0, 3], [2.5, 4]],
        [[0.0, 4], [1.5, 2], [2.0, 1], [3.25, 3]],
        [[0.0, 1], [1.0, 3], [2.0, 4], [3.0, 2]],
        [[0.0, 3], [1.5, 1], [2.75, 2]],
        [[0.0, 2], [0.75, 4], [2.0, 3], [3.0, 1]]
      ];
      const pat = patterns[bar % patterns.length];
      pat.forEach(([b, ci], i) => {
        const note = mood.root + 24 + chord[Math.min(ci, chord.length - 1)];
        this._bell(t0 + b * beat, note, (0.028 - i * 0.0015) * gainMul, -0.40 + ((ci * 2 + i) % 5) * 0.20, dur || 2.6, wet == null ? 0.86 : wet);
      });
    }

    // ————————————————————————————————————————
    // Synthesizer voices
    // ————————————————————————————————————————
    _pad(t, chord, length, mood, intensity, attack, release) {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.55;
      const cutoff = 620 + mood.bright * 1280 + intensity * 180;
      filter.frequency.setValueAtTime(cutoff, t);
      filter.frequency.linearRampToValueAtTime(cutoff * 1.12, t + length * 0.55);

      const env = ctx.createGain();
      const atk = attack == null ? Math.min(1.1, length * 0.34) : attack;
      const rel = release == null ? 1.45 : release;
      const peak = 0.086 * intensity;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak, t + Math.max(0.08, atk));
      env.gain.setValueAtTime(peak, t + Math.max(atk + 0.05, length * 0.78));
      env.gain.exponentialRampToValueAtTime(0.0001, t + length + rel);
      filter.connect(env);
      this._route(env, 0.46);

      chord.forEach((semi, i) => {
        const freq = this._midi(mood.root + semi);
        const detunes = [-4.5, 4.0, -2.5, 3.5, -3.0];
        [['sine', 0.105, 1], ['triangle', 0.036, 2.003]].forEach(([type, level, ratio], layer) => {
          const osc = ctx.createOscillator();
          const og = ctx.createGain();
          osc.type = type;
          osc.frequency.value = freq * ratio;
          osc.detune.value = detunes[(i + layer) % detunes.length];
          og.gain.value = level * (i === chord.length - 1 ? 0.78 : 1);
          osc.connect(og); og.connect(filter);
          osc.start(t); osc.stop(t + length + rel + 0.12);
        });
      });

      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 0.075 + (mood.bright * 0.025);
      lg.gain.value = 170;
      lfo.connect(lg); lg.connect(filter.frequency);
      lfo.start(t); lfo.stop(t + length + rel + 0.12);
    }

    _bass(t, midi, length, gain, wet) {
      const ctx = this.ctx, freq = this._midi(midi);
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'sine'; sub.type = 'triangle';
      osc.frequency.value = freq; sub.frequency.value = freq * 2;
      filter.type = 'lowpass'; filter.frequency.value = 260; filter.Q.value = 0.4;
      const subGain = ctx.createGain(); subGain.gain.value = 0.14;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(gain, t + 0.055);
      env.gain.setValueAtTime(gain, t + Math.max(0.12, length * 0.55));
      env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.22, length));
      osc.connect(filter); sub.connect(subGain); subGain.connect(filter);
      filter.connect(env); this._route(env, wet == null ? 0.12 : wet);
      osc.start(t); sub.start(t); osc.stop(t + length + 0.08); sub.stop(t + length + 0.08);
    }

    _pluck(t, midi, dur, gain, opts) {
      opts = opts || {};
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      const pan = this._panNode(opts.pan || 0);
      osc.type = opts.type || 'triangle';
      osc.frequency.setValueAtTime(this._midi(midi), t);
      filter.type = 'lowpass'; filter.Q.value = 0.75;
      const cut = opts.cutoff || 1900;
      filter.frequency.setValueAtTime(cut * 1.25, t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(320, cut * 0.58), t + Math.max(0.12, dur));
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(gain, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.08, dur));
      osc.connect(filter); filter.connect(env); env.connect(pan); this._route(pan, opts.wet == null ? 0.5 : opts.wet);
      osc.start(t); osc.stop(t + dur + 0.05);
    }

    _bell(t, midi, gain, panValue, dur, wet, detune) {
      const ctx = this.ctx;
      const freq = this._midi(midi);
      const pan = this._panNode(panValue || 0);
      const partials = [[1, 1], [2.005, 0.24], [3.985, 0.075]];
      partials.forEach(([ratio, level], i) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq * ratio;
        osc.detune.value = (detune || 0) * (i === 0 ? 1 : 0.3);
        const d = Math.max(0.18, (dur || 2.4) * Math.pow(level, 0.22));
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(gain * level, t + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, t + d);
        osc.connect(env); env.connect(pan);
        osc.start(t); osc.stop(t + d + 0.04);
      });
      this._route(pan, wet == null ? 0.72 : wet);
    }

    _stab(t, chord, root, gain, wet) {
      chord.slice(1, 4).forEach((n, i) => this._pluck(t + i * 0.014, root + 12 + n, 0.62, gain, { type: 'triangle', cutoff: 1800, pan: -0.18 + i * 0.18, wet: wet == null ? 0.48 : wet }));
    }

    _shaker(t, gain, panValue) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass'; filter.frequency.value = 4700;
      const band = ctx.createBiquadFilter(); band.type = 'peaking'; band.frequency.value = 7200; band.gain.value = 3; band.Q.value = 0.9;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(gain, t + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      const pan = this._panNode(panValue || 0);
      src.connect(filter); filter.connect(band); band.connect(env); env.connect(pan); this._route(pan, 0.20);
      this.noiseCursor = (this.noiseCursor + 0.173) % 1.65;
      src.start(t, this.noiseCursor, 0.14);
    }

    _wood(t, gain, panValue) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const pan = this._panNode(panValue || 0);
      osc.type = 'sine'; osc.frequency.setValueAtTime(760, t); osc.frequency.exponentialRampToValueAtTime(420, t + 0.055);
      env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(gain, t + 0.004); env.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(env); env.connect(pan); this._route(pan, 0.26);
      osc.start(t); osc.stop(t + 0.09);
    }

    _riser(t, dur, gain) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.Q.value = 1.0;
      filter.frequency.setValueAtTime(190, t);
      filter.frequency.exponentialRampToValueAtTime(4200, t + dur);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(gain, t + dur * 0.88);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.10);
      src.connect(filter); filter.connect(env); this._route(env, 0.72);
      src.start(t); src.stop(t + dur + 0.14);

      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine'; sub.frequency.setValueAtTime(48, t); sub.frequency.exponentialRampToValueAtTime(92, t + dur);
      sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(gain * 0.50, t + dur * 0.92); sg.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
      sub.connect(sg); this._route(sg, 0.08);
      sub.start(t); sub.stop(t + dur + 0.1);
    }
  }

  window.SnowMusic = new SnowMusicManager();
})();
