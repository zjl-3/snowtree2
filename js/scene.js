(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const CARRIER_TYPES = ['snow', 'plane', 'bubble', 'gift', 'star'];

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeInCubic(t) { t = clamp(t, 0, 1); return t * t * t; }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInOutCubic(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOutBack(t) { t = clamp(t, 0, 1); const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#ffffff').replace('#', '');
    const n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgba(hex, a) {
    const c = hexToRgb(hex); return `rgba(${c.r},${c.g},${c.b},${a})`;
  }

  function mix(hexA, hexB, t) {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    return `rgb(${Math.round(lerp(a.r, b.r, t))},${Math.round(lerp(a.g, b.g, t))},${Math.round(lerp(a.b, b.b, t))})`;
  }

  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y); ctx.closePath();
  }

  function drawSpark(ctx, x, y, outer, inner, points, color, alpha) {
    ctx.save(); ctx.globalAlpha *= alpha == null ? 1 : alpha;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / points, r = i % 2 === 0 ? outer : inner;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(x, y, 0, x, y, outer);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, mix(color, '#ffffff', 0.42)); g.addColorStop(1, color);
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
  }

  class SceneRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.w = window.innerWidth; this.h = window.innerHeight; this.dpr = 1;
      this.mode = 'prelude';
      this.externalTree = false;
      this.stage = 0; this.progress = 0; this.targetProgress = 0;
      this.transition = null; this.reveal = null; this.tree = null; this.afterReveal = null;
      this.bursts = []; this.pointer = { x: this.w * 0.5, y: this.h * 0.5 };
      this.lastNow = performance.now();
      this._seed = hashString('snow-into-tree-winter-world');
      this.stars = []; this.snow = []; this.town = [];
      this.resize(true);
      window.addEventListener('resize', () => this.resize(false));
      if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize(false));
      window.addEventListener('pointermove', e => { this.pointer.x = e.clientX; this.pointer.y = e.clientY; }, { passive: true });
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    resize(reinit) {
      const w = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 390);
      const h = Math.max(480, window.innerHeight || document.documentElement.clientHeight || 780);
      const changed = reinit || w !== this.w || h !== this.h;
      this.w = w; this.h = h; this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
      this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
      if (!changed) return;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const rng = mulberry32(this._seed);
      this.stars = Array.from({ length: w < 700 ? 90 : 150 }, () => ({
        x: rng(), y: rng() * 0.67, r: 0.45 + rng() * 1.55, base: 0.28 + rng() * 0.56,
        phase: rng() * TAU, speed: 0.55 + rng() * 1.5, tint: rng() > 0.83 ? (rng() > 0.5 ? '#a9e7ff' : '#ffd5ef') : '#f4fbff'
      }));
      const snowCount = w < 700 ? 56 : 92;
      this.snow = Array.from({ length: snowCount }, () => this._newSnow(rng, true));
      this.town = Array.from({ length: 12 }, (_, i) => ({
        nx: 0.035 + i * 0.085 + (rng() - 0.5) * 0.022, w: 0.045 + rng() * 0.035, h: 0.036 + rng() * 0.042,
        roof: 0.026 + rng() * 0.018, lit: rng() > 0.18, warm: rng() > 0.35, sign: rng() > 0.78, phase: rng() * TAU, kind: rng()
      }));
    }

    _newSnow(rng, anywhere) {
      return {
        x: rng() * this.w, y: anywhere ? rng() * this.h : -12 - rng() * 40,
        r: 0.8 + rng() * (this.w < 700 ? 2.5 : 3.1), speed: 14 + rng() * 34,
        drift: 7 + rng() * 14, sway: 0.45 + rng() * 0.95, phase: rng() * TAU,
        alpha: 0.22 + rng() * 0.56, depth: rng()
      };
    }

    setPrelude() {
      this.mode = 'prelude'; this.stage = 0; this.targetProgress = 0;
      this.transition = null; this.reveal = null; this.tree = null; this.afterReveal = null;
    }

    setStage(index) {
      this.stage = clamp(index, 0, 5);
      this.targetProgress = this.stage;
    }

    startTransition(opts) {
      const now = performance.now();
      const duration = opts.duration || 2300;
      this.mode = 'transition';
      this.transition = {
        start: now, duration, from: opts.from, to: opts.to, accent: opts.accent || '#7de8ff',
        glow: opts.glow || opts.accent || '#ffffff', label: opts.label || '', origin: opts.origin || { x: this.w * 0.5, y: this.h * 0.58 },
        answerId: opts.answerId || '',
        seed: hashString(`${opts.from}|${opts.to}|${opts.label}|${now}`),
        after: opts.after || null
      };
      this.targetProgress = typeof opts.to === 'number' ? opts.to : 5;
    }

    startReveal(profile, opts) {
      opts = opts || {};
      const now = performance.now();
      this.mode = 'reveal'; this.transition = null; this.tree = profile;
      this.reveal = { start: now, duration: opts.duration || (this.reduced ? 1000 : 3400) };
      this.afterReveal = opts.after || null;
      this.targetProgress = 5;
      this.bursts.length = 0;
    }

    reset() {
      this.transition = null; this.reveal = null; this.tree = null; this.afterReveal = null; this.bursts.length = 0;
    }

    triggerWish(x, y, accent, glow) {
      if (!this.tree || this.mode !== 'final') return;
      const rng = mulberry32((Date.now() ^ Math.floor(x * 31 + y * 17)) >>> 0);
      const colors = [accent || this.tree.palette.accents[0], glow || this.tree.palette.accents[1], ...this.tree.palette.accents];
      for (let i = 0; i < 28; i++) {
        const a = rng() * TAU, sp = 45 + rng() * 165;
        this.bursts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 1, decay: 0.50 + rng() * 0.48,
          size: 2 + rng() * 5.5, color: colors[i % colors.length], rot: rng() * TAU, vr: (rng() - 0.5) * 5,
          kind: i % 4 === 0 ? 'star' : 'dot'
        });
      }
      for (let i = 0; i < 3; i++) this.bursts.push({ ring: true, x, y, radius: 8 + i * 8, maxRadius: 72 + i * 28, life: 1, decay: 0.8 + i * 0.1, color: colors[i % colors.length] });
    }

    getTreeRect() {
      const w = this.w, h = this.h;
      if (w <= 760) {
        const top = Math.max(48, h * 0.062);
        const reserve = h < 700 ? 282 : 318;
        const bottom = h - reserve;
        const availH = Math.max(210, bottom - top);
        const targetW = Math.min(w * 0.88, availH * 0.90, 430);
        const targetH = targetW / 0.90;
        return { x: (w - targetW) / 2, y: top + (availH - targetH) / 2 - 4, w: targetW, h: targetH };
      }
      const cardW = w < 1080 ? 360 : 404;
      const sidePad = w < 1080 ? 28 : 42;
      const leftRegion = w - cardW - sidePad - 34;
      const top = Math.max(30, h * 0.035), availH = h - top - 20;
      const targetW = Math.min(leftRegion * 0.90, availH * 0.90, 810);
      const targetH = targetW / 0.90;
      return { x: (leftRegion - targetW) / 2 + (w < 1080 ? 4 : 14), y: top + (availH - targetH) / 2, w: targetW, h: targetH };
    }

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
      this.lastNow = now;
      const time = now / 1000;

      if (this.reveal && now - this.reveal.start >= this.reveal.duration) {
        const cb = this.afterReveal;
        this.mode = 'final'; this.reveal = null; this.afterReveal = null;
        if (cb) cb();
      }
      if (this.transition && now - this.transition.start >= this.transition.duration) {
        const tr = this.transition;
        this.transition = null;
        if (tr.after) tr.after();
      }

      const k = 1 - Math.exp(-dt * (this.reduced ? 5 : 2.8));
      this.progress += (this.targetProgress - this.progress) * k;
      this._updateSnow(dt, time);
      this._updateBursts(dt);
      this._draw(now, time);
      requestAnimationFrame(this._loop);
    }

    _updateSnow(dt, time) {
      const reduced = this.reduced ? 0.25 : 1;
      for (let i = 0; i < this.snow.length; i++) {
        const s = this.snow[i];
        s.y += s.speed * dt * reduced;
        s.x += (Math.sin(time * s.sway + s.phase) * s.drift - 5 - s.depth * 7) * dt * reduced;
        if (s.y > this.h + 14) { s.y = -14; s.x = Math.random() * this.w; }
        if (s.x < -18) s.x = this.w + 18; else if (s.x > this.w + 18) s.x = -18;
      }
    }

    _updateBursts(dt) {
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.life -= dt * b.decay;
        if (b.life <= 0) { this.bursts.splice(i, 1); continue; }
        if (!b.ring) {
          b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 78 * dt; b.vx *= Math.pow(0.22, dt); b.vy *= Math.pow(0.42, dt); b.rot += b.vr * dt;
        } else b.radius += (b.maxRadius - b.radius) * Math.min(1, dt * 4.2);
      }
    }

    _draw(now, time) {
      const ctx = this.ctx, w = this.w, h = this.h;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const p = clamp(this.progress / 5, 0, 1);

      this._drawSky(ctx, time, p);
      this._drawDigitalSky(ctx, time, p);
      this._drawRidges(ctx, p);
      this._drawTown(ctx, time, p);
      this._drawGround(ctx, time, p);
      this._drawSnow(ctx, false);
      this._drawAmbient(ctx, time, p);

      if (this.mode === 'transition' && this.transition) this._drawTransition(ctx, now, time);
      if (this.mode === 'reveal' && this.reveal && this.tree) this._drawReveal(ctx, now, time);
      if (this.mode === 'final' && this.tree) this._drawFinal(ctx, now, time);
      if (this.mode === 'prelude') this._drawPreludeAccent(ctx, time);

      this._drawSnow(ctx, true);
      this._drawBursts(ctx);
    }

    _drawSky(ctx, time, p) {
      const w = this.w, h = this.h;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#030817'); g.addColorStop(0.34, mix('#07152f', '#0b193b', p));
      g.addColorStop(0.64, mix('#0c2850', '#102b56', p)); g.addColorStop(0.79, '#102743'); g.addColorStop(1, '#050b19');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

      const glow1 = ctx.createRadialGradient(w * 0.74, h * 0.23, 0, w * 0.74, h * 0.23, Math.max(w, h) * 0.40);
      glow1.addColorStop(0, `rgba(72,65,172,${0.07 + p * 0.17})`); glow1.addColorStop(0.52, `rgba(28,122,154,${0.035 + p * 0.09})`); glow1.addColorStop(1, 'rgba(10,20,55,0)');
      ctx.fillStyle = glow1; ctx.fillRect(0, 0, w, h * 0.80);
      const glow2 = ctx.createRadialGradient(w * 0.18, h * 0.51, 0, w * 0.18, h * 0.51, Math.max(w, h) * 0.32);
      glow2.addColorStop(0, `rgba(29,118,164,${0.055 + p * 0.08})`); glow2.addColorStop(1, 'rgba(10,20,55,0)');
      ctx.fillStyle = glow2; ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.68 + 0.32 * Math.sin(time * s.speed + s.phase);
        ctx.fillStyle = rgba(s.tint, s.base * tw * (0.88 + p * 0.18));
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, TAU); ctx.fill();
        if (i % 23 === 0) {
          ctx.strokeStyle = rgba(s.tint, 0.18 * tw); ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(s.x * w - 5, s.y * h); ctx.lineTo(s.x * w + 5, s.y * h); ctx.moveTo(s.x * w, s.y * h - 5); ctx.lineTo(s.x * w, s.y * h + 5); ctx.stroke();
        }
      }
    }

    _drawDigitalSky(ctx, time, p) {
      if (p < 0.025) return;
      const w = this.w, h = this.h;
      const count = Math.min(5, Math.ceil(p * 5));
      ctx.save();
      for (let i = 0; i < count; i++) {
        const cx = w * (0.72 + Math.sin(i * 1.7) * 0.035), cy = h * (0.255 + i * 0.035);
        const rx = Math.min(w * 0.44, (150 + i * 72) * Math.max(0.72, w / 1100));
        const ry = Math.max(28, rx * (0.23 + i * 0.022));
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.23 + i * 0.13);
        ctx.strokeStyle = rgba(['#7edfff', '#b18cff', '#6ff1d0', '#ff9edc', '#ffd989'][i], 0.055 + p * 0.055);
        ctx.lineWidth = 1.25; ctx.setLineDash(i % 2 === 0 ? [3, 15] : [34, 12, 4, 15]); ctx.lineDashOffset = -time * (13 + i * 4);
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke();
        const angle = time * (0.11 + i * 0.025) * (i % 2 ? -1 : 1) + i * 1.4;
        const nx = Math.cos(angle) * rx, ny = Math.sin(angle) * ry;
        ctx.setLineDash([]); ctx.fillStyle = ['#8ee8ff', '#c0a5ff', '#86f5d7', '#ffaddf', '#ffe19c'][i]; ctx.globalAlpha = 0.34 + p * 0.42;
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(nx, ny, 2.4, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.65; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(nx, ny, 6.5, 0, TAU); ctx.stroke();
        ctx.restore();
      }

      // Geometric coordinate markers quietly appear as the world becomes more digital.
      const nodes = Math.min(8, Math.floor(p * 8 + 0.3));
      for (let i = 0; i < nodes; i++) {
        const side = i % 2 === 0 ? 0 : 1;
        const x = side ? w * (0.89 + (i % 3) * 0.027) : w * (0.06 + (i % 3) * 0.027);
        const y = h * (0.17 + i * 0.055 + Math.sin(time * 0.6 + i) * 0.008);
        const c = ['#73dfff', '#b395ff', '#6de8cb', '#ff9bd8'][i % 4];
        ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.08 + i); ctx.strokeStyle = rgba(c, 0.15 + p * 0.20); ctx.lineWidth = 1.2;
        ctx.strokeRect(-4.5, -4.5, 9, 9); ctx.fillStyle = rgba(c, 0.22); ctx.fillRect(-1.7, -1.7, 3.4, 3.4); ctx.restore();
        ctx.strokeStyle = rgba(c, 0.07 + p * 0.05); ctx.beginPath(); ctx.moveTo(x + (side ? -9 : 9), y); ctx.lineTo(x + (side ? -44 : 44), y); ctx.stroke();
      }

      if (p > 0.16) {
        const auroraA = 0.035 + p * 0.085;
        ctx.beginPath(); ctx.moveTo(0, h * 0.49);
        ctx.bezierCurveTo(w * 0.20, h * (0.43 + Math.sin(time * 0.16) * 0.012), w * 0.37, h * 0.55, w * 0.55, h * 0.46);
        ctx.bezierCurveTo(w * 0.72, h * 0.38, w * 0.86, h * 0.51, w, h * 0.43); ctx.lineTo(w, h * 0.56); ctx.lineTo(0, h * 0.58); ctx.closePath();
        const ag = ctx.createLinearGradient(0, h * 0.4, w, h * 0.6); ag.addColorStop(0, `rgba(61,208,178,0)`); ag.addColorStop(0.32, `rgba(74,221,196,${auroraA})`); ag.addColorStop(0.65, `rgba(145,105,238,${auroraA * 1.1})`); ag.addColorStop(1, `rgba(255,121,204,0)`);
        ctx.fillStyle = ag; ctx.fill();
      }
      ctx.restore();
    }

    _ridgeY(x, base, amp, phase, detail) {
      return base + amp * (Math.sin(x * 9.2 + phase) * 0.48 + Math.sin(x * 19.5 + phase * 1.8) * 0.27 + Math.sin(x * 36.1 + phase * 0.6) * 0.12) - Math.pow(Math.abs(Math.sin(x * 5.4 + phase * 0.4)), 6) * detail;
    }

    _drawRidge(ctx, baseNorm, ampNorm, phase, topColor, bottomColor, snowAlpha, detail, horizonNorm) {
      const w = this.w, h = this.h;
      const bottom = h * horizonNorm;
      const pts = [];
      const n = 48;
      for (let i = 0; i <= n; i++) { const x = i / n; pts.push({ x: x * w, y: h * this._ridgeY(x, baseNorm, ampNorm, phase, detail) }); }
      ctx.beginPath(); ctx.moveTo(0, bottom); ctx.lineTo(pts[0].x, pts[0].y);
      for (let i = 0; i < pts.length - 1; i++) { const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2; ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my); }
      ctx.lineTo(w, pts[pts.length - 1].y); ctx.lineTo(w, bottom); ctx.closePath();
      const g = ctx.createLinearGradient(0, h * baseNorm - 20, 0, bottom); g.addColorStop(0, topColor); g.addColorStop(1, bottomColor); ctx.fillStyle = g; ctx.fill();

      ctx.strokeStyle = `rgba(188,225,250,${snowAlpha})`; ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();

      if (snowAlpha > 0.08) {
        for (let i = 2; i < pts.length - 2; i += 3) {
          const p = pts[i], left = pts[i - 1], right = pts[i + 1];
          if (p.y < left.y || p.y < right.y) {
            const wedgeW = 11 + (i % 4) * 4;
            ctx.fillStyle = `rgba(202,232,252,${snowAlpha * 0.75})`;
            ctx.beginPath(); ctx.moveTo(p.x, p.y + 1); ctx.lineTo(p.x - wedgeW, p.y + wedgeW * 0.85); ctx.lineTo(p.x - wedgeW * 0.18, p.y + wedgeW * 0.64); ctx.lineTo(p.x + wedgeW * 0.32, p.y + wedgeW * 1.04); ctx.lineTo(p.x + wedgeW, p.y + wedgeW * 0.72); ctx.closePath(); ctx.fill();
          }
        }
      }
    }

    _drawRidges(ctx, p) {
      const h = this.h;
      this._drawRidge(ctx, 0.565, 0.070, 0.4, mix('#17355c', '#1d3868', p), '#0d203f', 0.12, 0.070, 0.78);
      this._drawRidge(ctx, 0.635, 0.068, 2.1, mix('#112d50', '#18335d', p), '#0b1932', 0.14, 0.082, 0.80);
      const g3 = ctx.createLinearGradient(0, h * 0.66, 0, h * 0.86); g3.addColorStop(0, '#0b2240'); g3.addColorStop(1, '#071326');
      this._drawRidge(ctx, 0.728, 0.055, 4.2, '#102c4d', '#071326', 0.13, 0.074, 0.86);
      // Snow banks on the near ridge.
      ctx.fillStyle = g3; ctx.globalAlpha = 0.46; ctx.fillRect(0, h * 0.70, this.w, h * 0.18); ctx.globalAlpha = 1;
    }

    _drawTown(ctx, time, p) {
      const w = this.w, h = this.h;
      const scale = clamp(w / 1200, 0.60, 1.05);
      const horizon = h * 0.704;
      const warm = ctx.createRadialGradient(w * 0.50, horizon - 4, 4, w * 0.50, horizon - 4, w * 0.42);
      warm.addColorStop(0, 'rgba(255,194,105,.15)'); warm.addColorStop(0.44, 'rgba(255,164,83,.055)'); warm.addColorStop(1, 'rgba(255,164,83,0)');
      ctx.fillStyle = warm; ctx.fillRect(0, horizon - h * 0.13, w, h * 0.25);

      // Dark tree line ties the houses into one warm distant town.
      ctx.fillStyle = '#08172b';
      for (let i = 0; i < 24; i++) {
        const x = (i / 23) * w + Math.sin(i * 3.7) * 12, by = horizon + 5 + Math.sin(i * 1.6) * 5, th = (12 + ((i * 7) % 10)) * scale;
        ctx.beginPath(); ctx.moveTo(x, by - th); ctx.lineTo(x + th * 0.42, by); ctx.lineTo(x - th * 0.42, by); ctx.closePath(); ctx.fill();
      }

      this.town.forEach((t, i) => {
        const cx = t.nx * w, bw = t.w * w * 0.82 + 9;
        const bh = t.h * h * 0.56 + 10, rh = t.roof * h * 0.48 + 7;
        const by = horizon + Math.sin(i * 2.25) * 5 + 6;
        const x = cx - bw / 2, y = by - bh;
        ctx.save();
        ctx.fillStyle = i % 3 === 0 ? '#071529' : '#09192f';
        ctx.fillRect(x, y, bw, bh);
        ctx.fillStyle = '#0b2038'; ctx.beginPath(); ctx.moveTo(x - 5, y + 1); ctx.lineTo(cx, y - rh); ctx.lineTo(x + bw + 5, y + 1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(196,228,249,.24)'; ctx.lineWidth = Math.max(1.2, 2.2 * scale); ctx.beginPath(); ctx.moveTo(x - 3, y - 1); ctx.lineTo(cx, y - rh); ctx.lineTo(x + bw + 3, y - 1); ctx.stroke();
        if (t.kind > 0.62) { ctx.fillStyle = '#08152a'; ctx.fillRect(x + bw * 0.62, y - rh * 0.68, Math.max(4, bw * 0.13), rh * 0.68); ctx.fillStyle = 'rgba(206,232,249,.28)'; ctx.fillRect(x + bw * 0.60, y - rh * 0.7, Math.max(6, bw * 0.17), 2.2); }
        if (t.lit) {
          const flick = 0.84 + 0.16 * Math.sin(time * 0.7 + t.phase);
          const wc = t.warm ? '#ffd287' : '#bcecff';
          const wx = x + bw * 0.24, wy = y + bh * 0.32, ww = Math.max(4, bw * 0.18), wh = Math.max(5, bh * 0.24);
          ctx.shadowColor = wc; ctx.shadowBlur = 10 * scale; ctx.fillStyle = rgba(wc, 0.88 * flick); ctx.fillRect(wx, wy, ww, wh);
          if (bw > 29) ctx.fillRect(x + bw * 0.62, wy, ww, wh);
          ctx.shadowBlur = 0;
        }
        if (t.sign) {
          const sx = x + bw * 0.48, sy = y + bh * 0.78;
          ctx.fillStyle = '#1a2430'; ctx.fillRect(sx - 1, sy, 2, 12 * scale); ctx.shadowColor = '#ffc66c'; ctx.shadowBlur = 8; ctx.fillStyle = rgba('#ffd691', 0.8); ctx.beginPath(); ctx.arc(sx, sy, 2.2 * scale, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
        }
        ctx.restore();
      });
    }

    _drawGround(ctx, time, p) {
      const w = this.w, h = this.h, top = h * 0.755;
      const g = ctx.createLinearGradient(0, top, 0, h);
      g.addColorStop(0, mix('#102b45', '#122b4c', p)); g.addColorStop(0.34, '#0a1d38'); g.addColorStop(1, '#040a17');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, top + 18); ctx.bezierCurveTo(w * 0.22, top - 8, w * 0.40, top + 24, w * 0.61, top + 2); ctx.bezierCurveTo(w * 0.78, top - 12, w * 0.92, top + 14, w, top + 4); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(151,207,241,.10)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, top + 18); ctx.bezierCurveTo(w * 0.22, top - 8, w * 0.40, top + 24, w * 0.61, top + 2); ctx.bezierCurveTo(w * 0.78, top - 12, w * 0.92, top + 14, w, top + 4); ctx.stroke();
      for (let i = 1; i <= 4; i++) {
        ctx.strokeStyle = `rgba(124,184,225,${0.035 + i * 0.008})`; ctx.beginPath();
        const yy = top + 34 + i * h * 0.047;
        ctx.moveTo(-10, yy + Math.sin(time * 0.12 + i) * 3); ctx.bezierCurveTo(w * 0.25, yy - 15, w * 0.42, yy + 18, w * 0.65, yy - 2); ctx.bezierCurveTo(w * 0.82, yy - 15, w * 0.94, yy + 8, w + 10, yy - 3); ctx.stroke();
      }
    }

    _drawSnow(ctx, foreground) {
      const w = this.w, h = this.h;
      for (let i = 0; i < this.snow.length; i++) {
        const s = this.snow[i];
        const isFront = s.depth > 0.72;
        if (isFront !== foreground) continue;
        const alpha = s.alpha * (foreground ? 0.72 : 0.90);
        if (foreground && s.depth > 0.90) {
          ctx.fillStyle = `rgba(224,244,255,${alpha * 0.20})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 2.1, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = `rgba(228,246,255,${alpha})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (foreground ? 0.80 : 0.65), 0, TAU); ctx.fill();
        if (!foreground && i % 13 === 0 && this.stage === 0) {
          ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.phase + s.y * 0.01); ctx.strokeStyle = `rgba(214,244,255,${alpha * 0.62})`; ctx.lineWidth = 0.9;
          for (let k = 0; k < 3; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-s.r * 2.4, 0); ctx.lineTo(s.r * 2.4, 0); ctx.moveTo(-s.r * 0.8, 0); ctx.lineTo(-s.r * 1.5, -s.r * 0.7); ctx.moveTo(s.r * 0.8, 0); ctx.lineTo(s.r * 1.5, -s.r * 0.7); ctx.stroke(); }
          ctx.restore();
        }
      }
    }

    _drawAmbient(ctx, time, p) {
      const w = this.w, h = this.h;
      if (this.mode === 'prelude') {
        const crystals = [[0.13, 0.24, 0.90], [0.86, 0.30, 0.74], [0.71, 0.68, 0.66], [0.23, 0.72, 0.58]];
        crystals.forEach((c, i) => {
          const x = c[0] * w + Math.sin(time * (0.18 + i * 0.03) + i * 1.7) * 24;
          const y = c[1] * h + Math.cos(time * (0.22 + i * 0.02) + i) * 18;
          drawCarrier(ctx, 'snow', x, y, c[2], Math.sin(time * 0.16 + i) * 0.25, this.reduced ? 0.12 : 0.23, '#9ce8ff', { quiet: true });
        });
        return;
      }
      if (this.mode !== 'journey' && this.mode !== 'transition') return;
      const stage = this.stage;
      if (stage === 1) {
        for (let i = 0; i < 3; i++) {
          const t = ((time * (0.045 + i * 0.008) + i * 0.36) % 1.25) - 0.12;
          const x = t * w, y = h * (0.21 + i * 0.12) + Math.sin(t * 8 + i) * 20;
          drawCarrier(ctx, 'plane', x, y, 0.30 + i * 0.05, Math.sin(t * 7 + i) * 0.12, 0.22 + i * 0.04, '#9eeeff', { quiet: true, flip: i % 2 === 1 });
        }
      } else if (stage === 2) {
        for (let i = 0; i < 9; i++) {
          const x = w * (0.08 + ((i * 0.173 + Math.sin(i * 2.3) * 0.08) % 0.86)) + Math.sin(time * 0.4 + i) * 18;
          const cycle = (time * (0.025 + (i % 3) * 0.006) + i * 0.17) % 1;
          const y = h * (0.76 - cycle * 0.62);
          ctx.save(); ctx.globalAlpha = 0.13 + 0.14 * Math.sin(cycle * Math.PI); ctx.strokeStyle = ['#8ee7ff', '#ffb0e5', '#b9a2ff'][i % 3]; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x, y, 7 + (i % 4) * 4, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.20)'; ctx.fill(); ctx.restore();
        }
      } else if (stage === 3) {
        for (let i = 0; i < 4; i++) {
          const x = w * (0.13 + i * 0.245) + Math.sin(time * 0.42 + i * 2.1) * 26;
          const y = h * (0.22 + (i % 2) * 0.20) + Math.cos(time * 0.34 + i) * 20;
          drawCarrier(ctx, 'gift', x, y, 0.32 + i * 0.03, Math.sin(time * 0.32 + i) * 0.16, 0.18 + (i % 2) * 0.04, ['#ff8a9b', '#ffd36d', '#77e6cf'][i % 3], { quiet: true });
        }
      } else if (stage === 4) {
        for (let i = 0; i < 3; i++) {
          const cycle = (time * (0.10 + i * 0.015) + i * 0.36) % 1.35;
          if (cycle > 1) continue;
          const x = w * (0.12 + cycle * 0.74), y = h * (0.17 + i * 0.115 + cycle * 0.12);
          ctx.save(); const g = ctx.createLinearGradient(x - 56, y - 18, x, y); g.addColorStop(0, 'rgba(150,209,255,0)'); g.addColorStop(1, 'rgba(220,247,255,.65)'); ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 58, y - 20); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
          drawSpark(ctx, x, y, 8, 2.2, 4, ['#9fe9ff', '#ffd477', '#ff9edc'][i], 0.6 * Math.sin(cycle * Math.PI));
        }
      }
    }

    _drawPreludeAccent(ctx, time) {
      // Deliberately quiet: only a soft horizon glow and one tiny shooting star.
      const cycle = (time * 0.055) % 1.6;
      if (cycle < 1) {
        const x = this.w * (0.14 + cycle * 0.56), y = this.h * (0.18 + cycle * 0.10);
        const fade = Math.sin(cycle * Math.PI);
        ctx.save(); const g = ctx.createLinearGradient(x - 50, y - 16, x, y); g.addColorStop(0, 'rgba(177,225,255,0)'); g.addColorStop(1, `rgba(232,247,255,${0.62 * fade})`); ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 55, y - 17); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
        drawSpark(ctx, x, y, 5.5, 1.6, 4, '#cceeff', fade * 0.7);
      }
    }

    _drawTransition(ctx, now, time) {
      const tr = this.transition, w = this.w, h = this.h;
      const t = clamp((now - tr.start) / tr.duration, 0, 1);
      const cx = w * 0.5, cy = h * (w < 640 ? 0.435 : 0.45);
      const mobile = w < 640;
      const fromType = CARRIER_TYPES[tr.from] || 'star';
      const toType = tr.to === 'energy' ? 'energy' : (CARRIER_TYPES[tr.to] || 'star');
      const rng = mulberry32(tr.seed);
      const accent = tr.accent, glow = tr.glow;
      const minDim = Math.min(w, h);

      // Atmospheric veil; the world dims while the carrier transforms.
      const veil = Math.sin(Math.PI * smooth(clamp((t - 0.02) / 0.96, 0, 1))) * 0.40;
      const veilG = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.72);
      veilG.addColorStop(0, `rgba(8,15,39,${veil * 0.46})`); veilG.addColorStop(0.45, `rgba(3,7,20,${veil})`); veilG.addColorStop(1, 'rgba(2,5,15,.22)');
      ctx.fillStyle = veilG; ctx.fillRect(0, 0, w, h);

      // Center bloom.
      const bloom = Math.pow(Math.sin(Math.PI * clamp(t / 0.82, 0, 1)), 1.4);
      const bg = ctx.createRadialGradient(cx, cy, 2, cx, cy, minDim * 0.40);
      bg.addColorStop(0, rgba(glow, 0.23 * bloom)); bg.addColorStop(0.30, rgba(accent, 0.13 * bloom)); bg.addColorStop(1, rgba(accent, 0));
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

      const imprintAlpha = Math.sin(Math.PI * clamp(t / 0.74, 0, 1)) * (mobile ? 0.74 : 0.86);
      if (imprintAlpha > 0.01) this._drawChoiceImprint(ctx, tr.from, tr.answerId, cx, cy, t, time, imprintAlpha, accent, glow, mobile);

      // Expanding rings.
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const ringT = (t * 1.45 - i * 0.16) % 1;
        if (ringT < 0 || ringT > 0.78) continue;
        const a = Math.sin(ringT / 0.78 * Math.PI) * (0.26 - i * 0.04);
        ctx.strokeStyle = rgba(i % 2 ? accent : glow, a); ctx.lineWidth = 1.4 + i * 0.5;
        ctx.beginPath(); ctx.ellipse(cx, cy, 46 + ringT * minDim * 0.34, 28 + ringT * minDim * 0.21, -0.25 + i * 0.25, 0, TAU); ctx.stroke();
      }
      ctx.restore();

      // Converging stardust starts around the captured answer and closes into the center.
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const sparkCount = this.reduced ? 20 : (mobile ? 38 : 58);
      for (let i = 0; i < sparkCount; i++) {
        const ang = rng() * TAU, dist = (0.13 + rng() * 0.40) * Math.min(w, h);
        const delay = (i % 8) * 0.007, local = clamp((t - delay) / 0.31, 0, 1);
        if (local <= 0 || local >= 1) { rng(); rng(); rng(); continue; }
        const e = easeInOutCubic(local);
        const swirl = (1 - e) * (0.75 + rng() * 0.9);
        const rad = dist * (1 - e);
        const ox = (tr.origin.x - cx) * 0.28, oy = (tr.origin.y - cy) * 0.28;
        const x = cx + ox * (1 - e) + Math.cos(ang + swirl) * rad;
        const y = cy + oy * (1 - e) + Math.sin(ang + swirl) * rad;
        const size = 1 + rng() * 3.2, col = i % 4 === 0 ? glow : (i % 3 === 0 ? '#ffffff' : accent);
        const alpha = Math.sin(local * Math.PI) * (0.50 + rng() * 0.45);
        ctx.strokeStyle = rgba(col, alpha * 0.5); ctx.lineWidth = 1.1; ctx.beginPath(); const tail = 12 + e * 22; ctx.moveTo(x, y); ctx.lineTo(cx + (x - cx) * (1 - tail / Math.max(rad, 1)), cy + (y - cy) * (1 - tail / Math.max(rad, 1))); ctx.stroke();
        ctx.fillStyle = rgba(col, alpha); ctx.beginPath(); ctx.arc(x, y, size, 0, TAU); ctx.fill();
      }
      ctx.restore();

      // The old carrier dissolves as the next one crystallizes.
      const fromAlpha = smooth(clamp((t - 0.10) / 0.10, 0, 1)) * (1 - smooth(clamp((t - 0.28) / 0.12, 0, 1)));
      if (fromAlpha > 0.002) {
        const s = (mobile ? 1.25 : 1.62) * (0.72 + 0.55 * easeOutCubic(clamp(t / 0.24, 0, 1)));
        drawCarrier(ctx, fromType, cx, cy, s, -0.12 + t * 5.0, fromAlpha, accent, { glowColor: glow, burst: smooth(clamp((t - 0.20) / 0.16, 0, 1)) });
      }

      // Shards spiral around the midpoint of the morph.
      const shardA = Math.sin(clamp((t - 0.20) / 0.31, 0, 1) * Math.PI) * 0.72;
      if (shardA > 0.01) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < (mobile ? 16 : 26); i++) {
          const base = rng() * TAU, sp = 0.7 + rng() * 1.7, radius = 18 + easeOutCubic(clamp((t - 0.2) / 0.36, 0, 1)) * (60 + rng() * 90);
          const a = base + t * sp * 7; const x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius * 0.68; const sr = 2 + rng() * 4;
          ctx.save(); ctx.translate(x, y); ctx.rotate(a * 1.5); ctx.globalAlpha = shardA; ctx.fillStyle = i % 3 === 0 ? glow : (i % 2 ? accent : '#ffffff'); ctx.beginPath(); ctx.moveTo(-sr, -sr * 0.45); ctx.lineTo(sr, 0); ctx.lineTo(-sr * 0.4, sr * 0.6); ctx.closePath(); ctx.fill(); ctx.restore();
        }
        ctx.restore();
      }

      // New carrier materializes with an elastic pop.
      const inP = clamp((t - 0.34) / 0.23, 0, 1);
      const outP = smooth(clamp((t - 0.67) / 0.29, 0, 1));
      if (inP > 0) {
        const baseScale = (mobile ? 1.34 : 1.72) * (0.55 + 0.45 * easeOutBack(inP));
        const travel = easeInOutCubic(outP);
        const x = lerp(cx, w + (mobile ? 78 : 110), travel) + Math.sin(Math.PI * travel) * w * 0.035;
        const y = lerp(cy, -66, travel) - Math.sin(Math.PI * travel) * h * 0.14;
        const rot = (1 - smooth(inP)) * -1.25 + Math.sin(time * 2 + 1) * 0.05 + travel * 0.44;
        const scale = baseScale * (1 - travel * 0.30);
        const alpha = smooth(inP) * (1 - smooth(clamp((t - 0.93) / 0.07, 0, 1)));

        if (travel > 0.005) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 1; i <= 12; i++) {
            const tt = clamp(t - i * 0.009, 0, 1), pp = smooth(clamp((tt - 0.67) / 0.29, 0, 1));
            if (pp <= 0) continue;
            const ex = easeInOutCubic(pp);
            const tx = lerp(cx, w + (mobile ? 78 : 110), ex) + Math.sin(Math.PI * ex) * w * 0.035;
            const ty = lerp(cy, -66, ex) - Math.sin(Math.PI * ex) * h * 0.14;
            ctx.fillStyle = rgba(i % 3 === 0 ? glow : accent, (1 - i / 13) * 0.28 * alpha); ctx.beginPath(); ctx.arc(tx + (i % 2 ? 1 : -1) * i * 0.8, ty + i * 0.5, Math.max(1.2, 6 - i * 0.35), 0, TAU); ctx.fill();
          }
          ctx.restore();
        }
        drawCarrier(ctx, toType, x, y, scale, rot, alpha, tr.to === 'energy' ? '#ffffff' : accent, { glowColor: glow, travel });
      }

      // Narrative microcopy is drawn in canvas so it can disappear cleanly with the morph.
      const caughtIn = smooth(clamp((t - 0.03) / 0.09, 0, 1)) * (1 - smooth(clamp((t - 0.25) / 0.09, 0, 1)));
      if (caughtIn > 0.01 && tr.label) {
        ctx.save(); ctx.globalAlpha = caughtIn; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(244,251,255,.94)'; ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 14;
        ctx.font = `600 ${mobile ? 17 : 23}px "Noto Serif SC", "Songti SC", "STSong", serif`; ctx.fillText(tr.label, cx, cy + (mobile ? 108 : 152));
        ctx.fillStyle = rgba(accent, 0.86); ctx.font = `600 ${mobile ? 10 : 12}px Georgia, serif`; ctx.fillText('CHOICE CAPTURED', cx, cy + (mobile ? 132 : 180)); ctx.restore();
      }

      const nextNames = ['雪片', '纸飞机', '气泡', '礼物', '星星'];
      const emerge = smooth(clamp((t - 0.42) / 0.10, 0, 1)) * (1 - smooth(clamp((t - 0.64) / 0.08, 0, 1)));
      if (emerge > 0.01 && tr.to !== 'energy') {
        ctx.save(); ctx.globalAlpha = emerge * 0.90; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(228,244,255,.86)'; ctx.font = `500 ${mobile ? 12 : 14}px "Noto Sans SC", "Microsoft YaHei", sans-serif`; ctx.fillText(`下一站 · ${nextNames[tr.to]}`, cx, cy + (mobile ? 105 : 145)); ctx.restore();
      }
    }

    _drawChoiceImprint(ctx, stage, answerId, cx, cy, t, time, alpha, accent, glow, mobile) {
      const unit = (mobile ? 1 : 1.24) * Math.min(this.w, this.h) / 700;
      const pop = easeOutCubic(clamp(t / 0.34, 0, 1));
      const spin = time * 0.42 + t * 2.4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalAlpha = alpha;
      const stroke = (color, width, dash) => { ctx.strokeStyle = color; ctx.lineWidth = width || 2; ctx.setLineDash(dash || []); };
      const spark = (x, y, r, color) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.7 + x * 0.01); stroke(color || '#ffffff', 1.5);
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke(); ctx.restore();
      };

      if (stage === 0) {
        if (answerId === 'courage') {
          for (let i = 0; i < 7; i++) {
            const a = i / 7 * TAU + spin * 0.25, r0 = 88 * unit * pop, r1 = (172 + (i % 3) * 24) * unit * pop;
            ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(r0, 0); ctx.lineTo(r0 + 30 * unit, -9 * unit); ctx.lineTo(r0 + 53 * unit, 10 * unit); ctx.lineTo(r1, -3 * unit); stroke(i % 2 ? accent : glow, i % 2 ? 2.2 : 4.2); ctx.stroke(); ctx.restore();
          }
        } else if (answerId === 'joy') {
          for (let i = 0; i < 18; i++) {
            const a = i / 18 * TAU + spin * 0.65, r = (125 + (i % 4) * 22) * unit * pop;
            ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r * 0.78); ctx.rotate(a + time); ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 2 ? accent : glow; ctx.fillRect(-4 * unit, -8 * unit, 8 * unit, 16 * unit); ctx.restore();
          }
          for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - spin * 0.3; spark(Math.cos(a) * 190 * unit * pop, Math.sin(a) * 140 * unit * pop, 7 * unit, accent); }
        } else if (answerId === 'freedom') {
          for (let i = 0; i < 5; i++) {
            const a = -0.55 + i * 0.28, len = (165 + i * 26) * unit * pop;
            ctx.save(); ctx.rotate(a + Math.sin(time + i) * 0.08); ctx.beginPath(); ctx.moveTo(34 * unit, 0); ctx.quadraticCurveTo(len * 0.52, -45 * unit, len, -10 * unit - i * 7 * unit); ctx.quadraticCurveTo(len * 0.53, 22 * unit, 34 * unit, 16 * unit); stroke(i % 2 ? accent : glow, 2.2 + i * 0.2); ctx.stroke(); ctx.restore();
          }
        } else if (answerId === 'luck') {
          for (let i = 0; i < 8; i++) {
            const a = i / 8 * TAU - spin * 0.38, r = (142 + (i % 2) * 38) * unit * pop, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.78;
            ctx.save(); ctx.translate(x, y); ctx.rotate(a + time); for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.ellipse(0, -9 * unit, 7 * unit, 11 * unit, 0, 0, TAU); ctx.fillStyle = rgba(i % 2 ? accent : glow, 0.52); ctx.fill(); } ctx.restore();
          }
        } else {
          for (let i = 0; i < 9; i++) {
            const a = i / 9 * TAU + spin * 0.48, r = (128 + (i % 3) * 34) * unit * pop, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.80;
            ctx.beginPath(); ctx.arc(x, y, (11 + (i % 3) * 3) * unit, 0, TAU); stroke(i % 2 ? accent : glow, 3); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 4 * unit, 0, TAU); ctx.fillStyle = '#fff3bd'; ctx.fill();
          }
        }
      } else if (stage === 1) {
        if (answerId === 'game') {
          for (let i = 0; i < 22; i++) {
            const a = (i % 8) / 8 * TAU + Math.floor(i / 8) * 0.16 + spin * 0.42, r = (118 + Math.floor(i / 8) * 42) * unit * pop, s = (9 + (i % 3) * 4) * unit;
            ctx.fillStyle = rgba(i % 3 === 0 ? '#ffffff' : i % 2 ? accent : glow, 0.48); ctx.fillRect(Math.cos(a) * r - s / 2, Math.sin(a) * r * 0.76 - s / 2, s, s);
          }
        } else if (answerId === 'book') {
          for (let i = 0; i < 7; i++) {
            const a = i / 7 * TAU + spin * 0.34, r = (142 + (i % 2) * 38) * unit * pop;
            ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r * 0.72); ctx.rotate(a + 0.3 + Math.sin(time + i) * 0.15);
            ctx.beginPath(); ctx.moveTo(0, 16 * unit); ctx.quadraticCurveTo(-23 * unit, 5 * unit, -36 * unit, 10 * unit); ctx.lineTo(-34 * unit, -15 * unit); ctx.quadraticCurveTo(-17 * unit, -20 * unit, 0, -9 * unit); ctx.quadraticCurveTo(17 * unit, -20 * unit, 34 * unit, -15 * unit); ctx.lineTo(36 * unit, 10 * unit); ctx.quadraticCurveTo(23 * unit, 5 * unit, 0, 16 * unit); ctx.fillStyle = rgba(i % 2 ? '#fff4dc' : accent, 0.42); ctx.fill(); stroke(i % 2 ? accent : '#fff4dc', 1.8); ctx.stroke(); ctx.restore();
          }
        } else if (answerId === 'cycle') {
          for (let side = -1; side <= 1; side += 2) {
            const wx = side * 125 * unit * pop, wy = 26 * unit;
            ctx.beginPath(); ctx.arc(wx, wy, 38 * unit, 0, TAU); stroke(side < 0 ? accent : glow, 3.2); ctx.stroke(); ctx.beginPath(); ctx.arc(wx, wy, 8 * unit, 0, TAU); ctx.stroke();
          }
          stroke('#ffffff', 3); ctx.beginPath(); ctx.moveTo(-125 * unit * pop, 26 * unit); ctx.lineTo(-58 * unit, -42 * unit); ctx.lineTo(22 * unit, -42 * unit); ctx.lineTo(125 * unit * pop, 26 * unit); ctx.moveTo(-125 * unit * pop, 26 * unit); ctx.lineTo(22 * unit, -42 * unit); ctx.lineTo(-38 * unit, 26 * unit); ctx.lineTo(-125 * unit * pop, 26 * unit); ctx.stroke();
        } else if (answerId === 'ball') {
          const a = spin * 1.4, bx = Math.cos(a) * 155 * unit * pop, by = Math.abs(Math.sin(a)) * -72 * unit * pop + 30 * unit;
          ctx.beginPath(); ctx.arc(bx, by, 37 * unit, 0, TAU); stroke(accent, 3.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(bx - 34 * unit, by - 2 * unit); ctx.quadraticCurveTo(bx, by + 3 * unit, bx + 21 * unit, by + 30 * unit); ctx.moveTo(bx - 12 * unit, by - 34 * unit); ctx.quadraticCurveTo(bx + 8 * unit, by, bx + 34 * unit, by + 8 * unit); ctx.moveTo(bx + 16 * unit, by - 32 * unit); ctx.quadraticCurveTo(bx + 6 * unit, by + 3 * unit, bx + 14 * unit, by + 34 * unit); stroke(glow, 2); ctx.stroke();
          stroke(rgba('#ffffff', 0.28), 1.5, [4, 10]); ctx.beginPath(); ctx.arc(0, 32 * unit, 172 * unit * pop, 0.18, Math.PI - 0.18); ctx.stroke(); ctx.setLineDash([]);
        } else {
          for (let i = 0; i < 3; i++) {
            const x = (i - 1) * 102 * unit, y = -58 * unit - Math.sin(i * 2 + time) * 16;
            ctx.beginPath(); ctx.arc(x - 30 * unit, y + 7 * unit, 28 * unit, Math.PI * 0.5, Math.PI * 1.5); ctx.arc(x, y - 5 * unit, 35 * unit, Math.PI, TAU * 0.88); ctx.arc(x + 30 * unit, y + 7 * unit, 24 * unit, Math.PI * 1.4, Math.PI * 0.5); ctx.closePath(); ctx.fillStyle = rgba(i === 1 ? '#ffffff' : accent, 0.18); ctx.fill(); stroke(accent, 2); ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(104 * unit, -122 * unit, 34 * unit, 0.5, 5.4); stroke(glow, 3); ctx.stroke();
        }
      } else if (stage === 2) {
        const r = 148 * unit * pop;
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + spin * 0.25; spark(Math.cos(a) * r * 1.22, Math.sin(a) * r * 0.84, 5 * unit, i % 2 ? accent : glow); }
        ctx.save(); ctx.rotate(Math.sin(time * 0.8) * 0.06); stroke(accent, 3.2);
        if (answerId === 'cat') { ctx.beginPath(); ctx.moveTo(-58 * unit, -28 * unit); ctx.lineTo(-72 * unit, -92 * unit); ctx.lineTo(-18 * unit, -58 * unit); ctx.quadraticCurveTo(0, -67 * unit, 18 * unit, -58 * unit); ctx.lineTo(72 * unit, -92 * unit); ctx.lineTo(58 * unit, -28 * unit); ctx.quadraticCurveTo(88 * unit, 22 * unit, 28 * unit, 48 * unit); ctx.lineTo(-28 * unit, 48 * unit); ctx.quadraticCurveTo(-88 * unit, 22 * unit, -58 * unit, -28 * unit); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-30 * unit, -8 * unit); ctx.lineTo(-30 * unit, 3 * unit); ctx.moveTo(30 * unit, -8 * unit); ctx.lineTo(30 * unit, 3 * unit); ctx.stroke(); }
        else if (answerId === 'penguin') { ctx.beginPath(); ctx.ellipse(0, 0, 68 * unit, 94 * unit, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 25 * unit, 38 * unit, 54 * unit, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-10 * unit, 10 * unit); ctx.lineTo(10 * unit, 10 * unit); ctx.lineTo(0, 26 * unit); ctx.closePath(); ctx.stroke(); }
        else if (answerId === 'fish') { ctx.beginPath(); ctx.moveTo(-86 * unit, 2 * unit); ctx.quadraticCurveTo(-22 * unit, -66 * unit, 62 * unit, -22 * unit); ctx.lineTo(102 * unit, -58 * unit); ctx.lineTo(90 * unit, 0); ctx.lineTo(102 * unit, 48 * unit); ctx.lineTo(60 * unit, 24 * unit); ctx.quadraticCurveTo(-22 * unit, 66 * unit, -86 * unit, 2 * unit); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-18 * unit, -18 * unit); ctx.quadraticCurveTo(0, -92 * unit, 64 * unit, -72 * unit); ctx.quadraticCurveTo(26 * unit, -52 * unit, 20 * unit, -20 * unit); ctx.stroke(); }
        else if (answerId === 'robot') { rr(ctx, -72 * unit, -54 * unit, 144 * unit, 106 * unit, 22 * unit); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -54 * unit); ctx.lineTo(0, -92 * unit); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -98 * unit, 9 * unit, 0, TAU); ctx.fillStyle = glow; ctx.fill(); for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.arc(s * 30 * unit, -6 * unit, 10 * unit, 0, TAU); ctx.fillStyle = accent; ctx.fill(); ctx.beginPath(); ctx.moveTo(s * 84 * unit, -12 * unit); ctx.lineTo(s * 84 * unit, 18 * unit); ctx.stroke(); } }
        else { ctx.beginPath(); ctx.arc(-54 * unit, -58 * unit, 26 * unit, 0, TAU); ctx.arc(54 * unit, -58 * unit, 26 * unit, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 6 * unit, 72 * unit, 68 * unit, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 26 * unit, 30 * unit, 23 * unit, 0, 0, TAU); ctx.stroke(); }
        ctx.restore();
      } else if (stage === 3) {
        const r = 154 * unit * pop;
        ctx.save(); ctx.rotate(spin * 0.18);
        if (answerId === 'savings') { for (let k = 0; k < 3; k++) { const x = (k - 1) * 112 * unit, y = Math.sin(time * 0.8 + k) * 16; for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.ellipse(x, y + (3 - j) * 9 * unit, 34 * unit, 12 * unit, 0, 0, TAU); ctx.fillStyle = rgba(j === 3 ? '#fff0a6' : accent, 0.26 + j * 0.07); ctx.fill(); stroke('#fff0a6', 1.8); ctx.stroke(); } } }
        else if (answerId === 'travel') { rr(ctx, -62 * unit, -54 * unit, 124 * unit, 108 * unit, 18 * unit); stroke(accent, 3.2); ctx.stroke(); rr(ctx, -26 * unit, -76 * unit, 52 * unit, 24 * unit, 9 * unit); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-58 * unit, 0); ctx.lineTo(58 * unit, 0); ctx.stroke(); stroke(glow, 2, [6, 11]); ctx.beginPath(); ctx.arc(0, 0, 168 * unit, -2.6, -0.55); ctx.stroke(); spark(122 * unit, -81 * unit, 12 * unit, glow); ctx.setLineDash([]); }
        else if (answerId === 'chance') { ctx.beginPath(); ctx.arc(-88 * unit, -24 * unit, 34 * unit, 0, TAU); ctx.stroke(); for (let k = 0; k < 4; k++) { ctx.save(); ctx.translate(108 * unit, 0); ctx.rotate(k * Math.PI / 2 + spin * 0.25); ctx.beginPath(); ctx.ellipse(0, -25 * unit, 13 * unit, 24 * unit, 0, 0, TAU); ctx.fillStyle = rgba(k % 2 ? accent : glow, 0.34); ctx.fill(); stroke(glow, 2); ctx.stroke(); ctx.restore(); } }
        else if (answerId === 'health') { const hx = 0, scale = 2.0 * unit; ctx.beginPath(); ctx.moveTo(hx, 54 * unit); ctx.bezierCurveTo(-112 * unit, -12 * unit, -88 * unit, -82 * unit, -44 * unit, -76 * unit); ctx.bezierCurveTo(-14 * unit, -74 * unit, 0, -48 * unit, 0, -38 * unit); ctx.bezierCurveTo(0, -48 * unit, 14 * unit, -74 * unit, 44 * unit, -76 * unit); ctx.bezierCurveTo(88 * unit, -82 * unit, 112 * unit, -12 * unit, 0, 54 * unit); ctx.closePath(); ctx.fillStyle = rgba(accent, 0.16); ctx.fill(); stroke(accent, 3.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-86 * unit, -4 * unit); ctx.lineTo(-42 * unit, -4 * unit); ctx.lineTo(-24 * unit, -34 * unit); ctx.lineTo(-2 * unit, 24 * unit); ctx.lineTo(20 * unit, -4 * unit); ctx.lineTo(86 * unit, -4 * unit); stroke('#ffffff', 3); ctx.stroke(); }
        else { for (let s = -1; s <= 1; s += 2) { const x = s * 44 * unit; ctx.beginPath(); ctx.arc(x, Math.sin(time + s) * 8, 54 * unit, 0, TAU); ctx.fillStyle = rgba(s < 0 ? accent : glow, 0.10); ctx.fill(); stroke(s < 0 ? accent : glow, 3); ctx.stroke(); } }
        ctx.restore();
      } else {
        const r = 160 * unit * pop;
        if (answerId === 'galaxy') { for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(-0.35 + i * 0.34 + spin * 0.16); stroke(rgba(i % 2 ? glow : accent, 0.62), 2.2, [4, 13]); ctx.beginPath(); ctx.ellipse(0, 0, r * (0.78 + i * 0.20), r * (0.27 + i * 0.07), 0, 0, TAU); ctx.stroke(); ctx.restore(); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + spin * 0.55; spark(Math.cos(a) * r, Math.sin(a) * r * 0.66, (5 + i % 3) * unit, i % 2 ? accent : glow); } }
        else if (answerId === 'festive') { for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + spin * 0.4, rr0 = r * (0.72 + (i % 3) * 0.17), x = Math.cos(a) * rr0, y = Math.sin(a) * rr0 * 0.68; ctx.save(); ctx.translate(x, y); ctx.rotate(a * 1.8 + time); ctx.fillStyle = i % 3 === 0 ? '#fff2c0' : i % 2 ? accent : glow; ctx.fillRect(-6 * unit, -2 * unit, 12 * unit, 4 * unit); ctx.restore(); } }
        else if (answerId === 'quirky') { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + spin * 0.46, rr0 = r * (0.78 + (i % 2) * 0.18); ctx.save(); ctx.translate(Math.cos(a) * rr0, Math.sin(a) * rr0 * 0.72); ctx.rotate(time + i * 1.7); ctx.beginPath(); if (i % 3 === 0) { ctx.arc(0, 0, 17 * unit, 0, TAU); } else if (i % 3 === 1) { ctx.moveTo(0, -19 * unit); ctx.lineTo(18 * unit, 15 * unit); ctx.lineTo(-18 * unit, 15 * unit); ctx.closePath(); } else { ctx.moveTo(-17 * unit, 0); ctx.lineTo(17 * unit, 0); ctx.moveTo(0, -17 * unit); ctx.lineTo(0, 17 * unit); } stroke(i % 2 ? accent : glow, 3); ctx.stroke(); ctx.restore(); } }
        else if (answerId === 'dreamy') { ctx.save(); ctx.rotate(-0.3 + spin * 0.12); ctx.beginPath(); ctx.arc(0, 0, 112 * unit, 0.65, 5.45); ctx.arc(38 * unit, -8 * unit, 88 * unit, 4.65, 1.2, true); ctx.closePath(); ctx.fillStyle = rgba(glow, 0.18); ctx.fill(); stroke(accent, 3); ctx.stroke(); ctx.restore(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + spin * 0.33; spark(Math.cos(a) * r * 1.03, Math.sin(a) * r * 0.72, 7 * unit, i % 2 ? accent : '#fff2c8'); } }
        else { ctx.save(); ctx.rotate(-0.35 + Math.sin(time * 0.25) * 0.08); for (let i = 0; i < 3; i++) { const x = (i - 1) * 36 * unit, len = (160 - Math.abs(i - 1) * 28) * unit * pop; const g = ctx.createLinearGradient(0, 0, -len, 0); g.addColorStop(0, i === 1 ? '#ffffff' : accent); g.addColorStop(1, rgba(i === 1 ? glow : accent, 0)); stroke(g, i === 1 ? 4 : 2.4); ctx.beginPath(); ctx.moveTo(0, x * 0.55); ctx.quadraticCurveTo(-len * 0.48, x * 1.2 - 25 * unit, -len, x * 0.55 + 16 * unit); ctx.stroke(); } spark(16 * unit, 0, 17 * unit, '#fff6c7'); ctx.restore(); }
      }
      ctx.restore();
    }

    _drawReveal(ctx, now, time) {
      const rv = this.reveal, p = this.tree, w = this.w, h = this.h;
      const t = clamp((now - rv.start) / rv.duration, 0, 1);
      const cx = w * 0.5, cy = h * (w < 640 ? 0.42 : 0.44);
      const minDim = Math.min(w, h);
      const rng = mulberry32((p.seed ^ 0x42424242) >>> 0);
      const accent = p.answers[0].accent, glow = p.answers[0].glow;
      const soften = this.reduced ? 0.70 : 1;

      // Dark gathering field.
      const gatherFade = smooth(clamp(t / 0.08, 0, 1)) * (1 - smooth(clamp((t - 0.58) / 0.25, 0, 1)));
      const vg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.76);
      vg.addColorStop(0, `rgba(12,20,54,${gatherFade * 0.42})`); vg.addColorStop(0.48, `rgba(3,7,19,${gatherFade * 0.72})`); vg.addColorStop(1, `rgba(1,4,12,${gatherFade * 0.42})`);
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);

      if (t < 0.66) {
        const gather = smooth(clamp(t / 0.44, 0, 1));
        const energy = easeInCubic(gather);
        const coreR = (18 + minDim * 0.13 * energy) * (1 + 0.06 * Math.sin(time * 18));

        // Swirling answer signs.
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const carrierCount = 5;
        for (let i = 0; i < carrierCount; i++) {
          const local = clamp((t - i * 0.018) / 0.44, 0, 1);
          if (local <= 0 || local >= 1) continue;
          const e = easeInCubic(local);
          const a = i * 1.257 + local * (3.2 + i * 0.25) + 0.3;
          const radius = (0.37 - e * 0.33) * minDim;
          const x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius * 0.68;
          const alpha = Math.sin(local * Math.PI) * 0.78;
          drawCarrier(ctx, CARRIER_TYPES[i], x, y, (w < 640 ? 0.42 : 0.58) * (1 - e * 0.48), a + local * 3, alpha, p.answers[i].accent, { glowColor: p.answers[i].glow, quiet: true });
        }

        const particleCount = this.reduced ? 52 : (w < 640 ? 85 : 130);
        for (let i = 0; i < particleCount; i++) {
          const ang = rng() * TAU, startDist = (0.19 + rng() * 0.46) * Math.max(w, h) * 0.72;
          const delay = rng() * 0.13, local = clamp((t - delay) / 0.43, 0, 1);
          const e = easeInCubic(local);
          const swirl = (1 - e) * (1.2 + rng() * 2.4);
          const rad = startDist * (1 - e * 0.94);
          const x = cx + Math.cos(ang + swirl) * rad, y = cy + Math.sin(ang + swirl) * rad * 0.70;
          const size = 1 + rng() * 3.8, c = [accent, glow, p.answers[2].accent, p.answers[3].accent, '#ffffff'][i % 5];
          const alpha = Math.sin(local * Math.PI) * (0.42 + rng() * 0.52);
          ctx.strokeStyle = rgba(c, alpha * 0.45); ctx.lineWidth = 1 + rng() * 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx + (x - cx) * (1 - 16 / Math.max(rad, 18)), cy + (y - cy) * (1 - 16 / Math.max(rad, 18))); ctx.stroke();
          ctx.fillStyle = rgba(c, alpha); ctx.beginPath(); ctx.arc(x, y, size, 0, TAU); ctx.fill();
        }

        // Luminous energy heart.
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2.8);
        cg.addColorStop(0, `rgba(255,255,255,${0.62 + energy * 0.35})`); cg.addColorStop(0.20, rgba(glow, 0.55 + energy * 0.32)); cg.addColorStop(0.48, rgba(accent, 0.25 + energy * 0.22)); cg.addColorStop(1, rgba(accent, 0));
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, coreR * 2.8, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${0.55 + energy * 0.42})`; ctx.beginPath(); ctx.arc(cx, cy, coreR * 0.30, 0, TAU); ctx.fill();

        for (let i = 0; i < 4; i++) {
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(time * (0.65 + i * 0.22) * (i % 2 ? -1 : 1) + i);
          ctx.strokeStyle = rgba(i % 2 ? glow : accent, (0.18 + energy * 0.36) * (1 - smooth(clamp((t - 0.50) / 0.15, 0, 1)))); ctx.lineWidth = 1.4 + i * 0.5;
          ctx.setLineDash([20 + i * 9, 13 + i * 5]); ctx.beginPath(); ctx.ellipse(0, 0, coreR * (1.05 + i * 0.32), coreR * (0.48 + i * 0.22), 0, 0, TAU); ctx.stroke(); ctx.restore();
        }
        ctx.restore();
      }

      // White-out singularity.
      const flashIn = smooth(clamp((t - 0.40) / 0.065, 0, 1));
      const flashOut = 1 - smooth(clamp((t - 0.535) / 0.135, 0, 1));
      const flash = flashIn * flashOut;
      if (flash > 0.001) {
        const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.80);
        fg.addColorStop(0, `rgba(255,255,255,${flash * 0.99 * soften})`); fg.addColorStop(0.46, `rgba(241,251,255,${flash * 0.93 * soften})`); fg.addColorStop(0.78, `rgba(201,234,255,${flash * 0.70 * soften})`); fg.addColorStop(1, `rgba(169,216,255,${flash * 0.36 * soften})`);
        ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(cx, cy);
        for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + time * 0.05; const len = minDim * (0.25 + 0.45 * smooth(clamp((t - 0.40) / 0.18, 0, 1))); ctx.strokeStyle = `rgba(255,255,255,${flash * 0.34})`; ctx.lineWidth = i % 2 ? 2 : 5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 55, Math.sin(a) * 55); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke(); }
        ctx.restore();
      }

      // The fallback 2D tree grows out of the remaining light when WebGL is unavailable.
      if (t > 0.545 && !this.externalTree) {
        const appear = smooth(clamp((t - 0.545) / 0.14, 0, 1));
        const treeT = easeOutCubic(clamp((t - 0.56) / 0.38, 0, 1));
        const rect = this.getTreeRect();
        const aura = ctx.createRadialGradient(rect.x + rect.w * 0.5, rect.y + rect.h * 0.45, 20, rect.x + rect.w * 0.5, rect.y + rect.h * 0.45, Math.max(rect.w, rect.h) * 0.62);
        aura.addColorStop(0, rgba(p.palette.light[1], 0.22 * appear)); aura.addColorStop(0.45, rgba(p.palette.aura[0], 0.16 * appear)); aura.addColorStop(1, rgba(p.palette.aura[0], 0));
        ctx.fillStyle = aura; ctx.fillRect(rect.x - rect.w * 0.30, rect.y - rect.h * 0.12, rect.w * 1.60, rect.h * 1.26);

        // Radial sparks burst away as the branches set.
        const burstT = clamp((t - 0.57) / 0.34, 0, 1);
        if (burstT > 0 && burstT < 1) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 44; i++) {
            const a = rng() * TAU, d = easeOutCubic(burstT) * (rect.w * (0.32 + rng() * 0.64));
            const x = rect.x + rect.w * 0.5 + Math.cos(a) * d, y = rect.y + rect.h * 0.52 + Math.sin(a) * d * 0.86;
            const al = (1 - burstT) * (0.36 + rng() * 0.45); ctx.fillStyle = rgba(i % 2 ? accent : glow, al); ctx.beginPath(); ctx.arc(x, y, 1.2 + rng() * 2.8, 0, TAU); ctx.fill();
          }
          ctx.restore();
        }

        SnowTree.drawComposite(ctx, p, rect, {
          time, alpha: appear, scale: 0.88 + 0.12 * treeT, yOffset: (1 - treeT) * 24,
          sway: Math.sin(time * 0.8) * 0.0035 * treeT
        });

        // A vertical light sweep reveals the needle layers.
        if (burstT > 0 && burstT < 0.82) {
          const sweepP = clamp(burstT / 0.82, 0, 1), sx = rect.x + rect.w * (0.06 + sweepP * 0.88);
          ctx.save(); ctx.globalCompositeOperation = 'screen';
          const sg = ctx.createLinearGradient(sx - 70, 0, sx + 70, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(238,250,255,${0.24 * Math.sin(sweepP * Math.PI)})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg; ctx.fillRect(sx - 70, rect.y - 20, 140, rect.h + 35); ctx.restore();
        }
      } else if (t > 0.545 && this.externalTree) {
        // The WebGL tree handles its own staged growth; leave only a world-space bloom and sparks behind it.
        const appear = smooth(clamp((t - 0.545) / 0.14, 0, 1));
        const rect = this.getTreeRect();
        const aura = ctx.createRadialGradient(rect.x + rect.w * 0.5, rect.y + rect.h * 0.45, 20, rect.x + rect.w * 0.5, rect.y + rect.h * 0.45, Math.max(rect.w, rect.h) * 0.65);
        aura.addColorStop(0, rgba(p.palette.light[1], 0.24 * appear)); aura.addColorStop(0.45, rgba(p.palette.aura[0], 0.17 * appear)); aura.addColorStop(1, rgba(p.palette.aura[0], 0));
        ctx.fillStyle = aura; ctx.fillRect(rect.x - rect.w * 0.34, rect.y - rect.h * 0.14, rect.w * 1.68, rect.h * 1.30);
      }
    }

    _drawFinal(ctx, now, time) {
      const p = this.tree, rect = this.getTreeRect();
      const sway = Math.sin(time * 0.72) * 0.0045 + ((this.pointer.x / this.w) - 0.5) * 0.008;

      const aura = ctx.createRadialGradient(rect.x + rect.w * 0.5, rect.y + rect.h * 0.47, 20, rect.x + rect.w * 0.5, rect.y + rect.h * 0.47, Math.max(rect.w, rect.h) * 0.66);
      aura.addColorStop(0, rgba(p.palette.light[1], 0.20)); aura.addColorStop(0.40, rgba(p.palette.aura[0], 0.17)); aura.addColorStop(0.72, rgba(p.palette.aura[1], 0.07)); aura.addColorStop(1, rgba(p.palette.aura[0], 0));
      ctx.fillStyle = aura; ctx.fillRect(rect.x - rect.w * 0.32, rect.y - rect.h * 0.15, rect.w * 1.64, rect.h * 1.34);
      if (this.externalTree) return;

      // Ground halo under the tree, with a profile-colored cast.
      ctx.save();
      const gx = rect.x + rect.w * 0.5, gy = rect.y + rect.h * 0.935;
      const gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, rect.w * 0.42);
      gg.addColorStop(0, rgba(p.palette.light[1], 0.22)); gg.addColorStop(0.46, rgba(p.palette.accents[0], 0.09)); gg.addColorStop(1, rgba(p.palette.accents[0], 0));
      ctx.fillStyle = gg; ctx.globalCompositeOperation = 'screen'; ctx.beginPath(); ctx.ellipse(gx, gy, rect.w * 0.42, rect.h * 0.075, 0, 0, TAU); ctx.fill(); ctx.restore();

      SnowTree.drawComposite(ctx, p, rect, { time, alpha: 1, scale: 1, sway });

      // One slow, thin orbit line behind/over the tree edge makes the final space feel alive.
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.translate(rect.x + rect.w * 0.5, rect.y + rect.h * 0.54); ctx.rotate(-0.22);
      const rx = rect.w * 0.48, ry = rect.h * 0.095;
      ctx.strokeStyle = rgba(p.palette.accents[0], 0.12); ctx.lineWidth = 1.1; ctx.setLineDash([5, 15]); ctx.lineDashOffset = -time * 11;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      const a = time * 0.19 + 0.8, nx = Math.cos(a) * rx, ny = Math.sin(a) * ry;
      ctx.fillStyle = p.palette.accents[1]; ctx.shadowColor = p.palette.accents[1]; ctx.shadowBlur = 14; ctx.globalAlpha = 0.82; ctx.beginPath(); ctx.arc(nx, ny, Math.max(2.4, rect.w * 0.007), 0, TAU); ctx.fill(); ctx.restore();
    }

    _drawBursts(ctx) {
      if (!this.bursts.length) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      this.bursts.forEach(b => {
        ctx.globalAlpha = clamp(b.life, 0, 1);
        if (b.ring) {
          ctx.strokeStyle = rgba(b.color, 0.58); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, TAU); ctx.stroke();
        } else if (b.kind === 'star') {
          drawSpark(ctx, b.x, b.y, b.size * 2.2, b.size * 0.62, 4, b.color, b.life);
        } else {
          ctx.fillStyle = b.color; ctx.shadowColor = b.color; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(b.x, b.y, b.size, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
        }
      });
      ctx.restore();
    }
  }

  function drawCarrier(ctx, type, x, y, scale, rot, alpha, accent, opts) {
    opts = opts || {};
    const glow = opts.glowColor || accent || '#ffffff';
    const quiet = !!opts.quiet;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(scale || 1, scale || 1); ctx.globalAlpha *= alpha == null ? 1 : alpha;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (!quiet && !opts.burst) {
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, type === 'bubble' ? 82 : 110);
      halo.addColorStop(0, rgba(glow, 0.22)); halo.addColorStop(0.42, rgba(accent || '#8ee8ff', 0.10)); halo.addColorStop(1, rgba(accent || '#8ee8ff', 0));
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, 115, 0, TAU); ctx.fill();
    }

    if (type === 'snow') {
      ctx.save(); ctx.rotate((opts.quiet ? 0.12 : 0));
      ctx.shadowColor = '#9eeeff'; ctx.shadowBlur = quiet ? 4 : 18;
      const r = 38;
      const g = ctx.createRadialGradient(-15, -18, 2, 0, 0, 55); g.addColorStop(0, '#ffffff'); g.addColorStop(0.42, '#cff5ff'); g.addColorStop(1, accent || '#80dfff');
      ctx.strokeStyle = g; ctx.fillStyle = g; ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        ctx.save(); ctx.rotate(i * Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.stroke();
        for (let k = 0; k < 2; k++) {
          const yy = -r * (0.46 + k * 0.27), len = r * (0.25 - k * 0.055);
          ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(len, yy - len * 0.62); ctx.moveTo(0, yy); ctx.lineTo(-len, yy - len * 0.62); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, yy + 5); ctx.lineTo(len * 0.68, yy + 3); ctx.moveTo(0, yy + 5); ctx.lineTo(-len * 0.68, yy + 3); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.shadowBlur = 0; ctx.fillStyle = '#f5fdff'; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6; const px = Math.cos(a) * 9, py = Math.sin(a) * 9; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = accent || '#7ddaff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    } else if (type === 'plane') {
      ctx.save(); if (opts.flip) ctx.scale(-1, 1); ctx.shadowColor = '#8fe8ff'; ctx.shadowBlur = quiet ? 4 : 18; ctx.rotate(-0.06);
      const p1 = ctx.createLinearGradient(-50, -28, 34, 20); p1.addColorStop(0, '#ffffff'); p1.addColorStop(0.55, '#d9f5ff'); p1.addColorStop(1, accent || '#7edfff');
      ctx.fillStyle = p1; ctx.beginPath(); ctx.moveTo(52, -10); ctx.lineTo(-48, -25); ctx.lineTo(-8, 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#98d9f2'; ctx.beginPath(); ctx.moveTo(52, -10); ctx.lineTo(-8, 3); ctx.lineTo(-20, 27); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#edfaff'; ctx.beginPath(); ctx.moveTo(-48, -25); ctx.lineTo(-8, 3); ctx.lineTo(-32, 19); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-48, -25); ctx.lineTo(52, -10); ctx.lineTo(-20, 27); ctx.moveTo(-8, 3); ctx.lineTo(52, -10); ctx.moveTo(-48, -25); ctx.lineTo(-8, 3); ctx.lineTo(-32, 19); ctx.stroke();
      ctx.fillStyle = rgba(accent || '#6edcff', 0.75); ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-8, 7); ctx.lineTo(-22, 12); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (type === 'bubble') {
      const r = 40;
      const g = ctx.createRadialGradient(-14, -16, 2, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.32)'); g.addColorStop(0.28, rgba(accent || '#8de7ff', 0.10)); g.addColorStop(0.76, rgba(accent || '#8de7ff', 0.14)); g.addColorStop(1, 'rgba(215,245,255,.35)');
      ctx.shadowColor = accent || '#8de7ff'; ctx.shadowBlur = quiet ? 4 : 20;
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
      const rim = ctx.createLinearGradient(-r, -r, r, r); rim.addColorStop(0, '#ffffff'); rim.addColorStop(0.35, accent || '#7ee6ff'); rim.addColorStop(0.68, '#ffb4ea'); rim.addColorStop(1, 'rgba(255,255,255,.68)');
      ctx.strokeStyle = rim; ctx.lineWidth = 2.7; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.36)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, r - 6, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.86)'; ctx.beginPath(); ctx.ellipse(-17, -20, 7, 13, -0.58, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.beginPath(); ctx.arc(16, 17, 5.2, 0, TAU); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(accent || '#8de7ff', 0.52); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(48 + i * 8, -28 + i * 15, 4.5 + i * 2.2, 0, TAU); ctx.stroke(); }
      if (!quiet) drawSpark(ctx, 20, -26, 6, 1.8, 4, '#ffffff', 0.82);
    } else if (type === 'gift') {
      ctx.shadowColor = accent || '#ff7e9a'; ctx.shadowBlur = quiet ? 4 : 20;
      const boxW = 70, boxH = 55, bx = -35, by = -20;
      const bg = ctx.createLinearGradient(bx, by, bx + boxW, by + boxH); bg.addColorStop(0, mix(accent || '#ff7188', '#ffffff', 0.22)); bg.addColorStop(0.48, accent || '#ff7188'); bg.addColorStop(1, mix(accent || '#ff7188', '#23113f', 0.48));
      ctx.fillStyle = bg; rr(ctx, bx, by, boxW, boxH, 6); ctx.fill();
      const lid = ctx.createLinearGradient(bx, by - 13, bx + boxW, by + 2); lid.addColorStop(0, mix(accent || '#ff7188', '#ffffff', 0.48)); lid.addColorStop(1, mix(accent || '#ff7188', '#341038', 0.22));
      ctx.fillStyle = lid; rr(ctx, bx - 6, by - 13, boxW + 12, 19, 5); ctx.fill(); ctx.shadowBlur = 0;
      const rib = ctx.createLinearGradient(-11, 0, 11, 0); rib.addColorStop(0, '#ffe59a'); rib.addColorStop(0.5, '#fff7d1'); rib.addColorStop(1, '#ffd166');
      ctx.fillStyle = rib; ctx.fillRect(-8, by - 13, 16, boxH + 13); ctx.fillRect(bx - 6, by - 2, boxW + 12, 12);
      ctx.strokeStyle = '#ffe6a0'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, by - 12); ctx.bezierCurveTo(-36, -72, -55, -37, 0, by - 12); ctx.bezierCurveTo(36, -72, 55, -37, 0, by - 12); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, by - 12); ctx.bezierCurveTo(-23, -53, -40, -40, -13, by - 17); ctx.stroke();
      ctx.fillStyle = '#fff0b5'; ctx.beginPath(); ctx.arc(0, by - 12, 8, 0, TAU); ctx.fill(); ctx.strokeStyle = '#b6684f'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.34)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(bx + 7, by + 8); ctx.lineTo(bx + 7, by + boxH - 8); ctx.stroke();
    } else if (type === 'star') {
      ctx.shadowColor = glow; ctx.shadowBlur = quiet ? 5 : 24;
      ctx.save(); ctx.strokeStyle = rgba(accent || '#ffd166', 0.62); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 2, 58, 22, -0.28, 0, TAU); ctx.stroke(); ctx.fillStyle = accent || '#ffd166'; ctx.beginPath(); ctx.arc(47, -15, 4.2, 0, TAU); ctx.fill(); ctx.restore();
      const g = ctx.createRadialGradient(-10, -12, 2, 0, 0, 52); g.addColorStop(0, '#ffffff'); g.addColorStop(0.28, mix(accent || '#ffd166', '#ffffff', 0.55)); g.addColorStop(0.72, accent || '#ffd166'); g.addColorStop(1, mix(glow, '#4c2d74', 0.25));
      ctx.fillStyle = g; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 === 0 ? (i % 4 === 0 ? 48 : 36) : 15; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.68)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -39); ctx.lineTo(4, -12); ctx.closePath(); ctx.fill();
      if (!quiet) { drawSpark(ctx, -29, -22, 7, 2, 4, '#ffffff', 0.9); drawSpark(ctx, 28, 22, 5.5, 1.7, 4, '#ffffff', 0.8); }
    } else if (type === 'energy') {
      const core = 29 + (opts.travel || 0) * 8;
      const cg = ctx.createRadialGradient(-7, -7, 1, 0, 0, core * 2.5); cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.20, '#ffffff'); cg.addColorStop(0.42, rgba(glow, 0.82)); cg.addColorStop(0.67, rgba(accent, 0.32)); cg.addColorStop(1, rgba(accent, 0));
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, core * 2.5, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate(-0.3 + i * 1.3 + (opts.travel || 0) * 3); ctx.strokeStyle = rgba(i % 2 ? glow : '#ffffff', 0.62 - i * 0.08); ctx.lineWidth = 2.2; ctx.setLineDash([24 + i * 6, 10 + i * 3]); ctx.beginPath(); ctx.ellipse(0, 0, 48 + i * 8, 18 + i * 4, 0, 0, TAU); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
    }

    // Dissolution flecks bridge the old and new carriers during the morph peak.
    if (opts.burst && opts.burst > 0.01) {
      const rng = mulberry32(hashString(type + String(Math.round(x + y))));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 20; i++) {
        const a = rng() * TAU, d = 18 + opts.burst * (42 + rng() * 58);
        ctx.fillStyle = rgba(i % 2 ? glow : '#ffffff', (1 - opts.burst) * (0.45 + rng() * 0.4)); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 1.4 + rng() * 3.2, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  window.SnowScene = { SceneRenderer, drawCarrier };
})();
