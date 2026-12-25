(function () {
  'use strict';

  // V3 HD motion keepsake: 720 × 960, 20 fps, 60 frames = a 3.0 second loop.
  // The old 360 × 480 recorder was the main reason saved cards looked soft on phones.
  const W = 720, H = 960, FPS = 20, FRAME_COUNT = 60, DURATION = FRAME_COUNT / FPS;
  const DELAY_CS = Math.round(100 / FPS);
  const TAU = Math.PI * 2;
  const SAMPLE_STEP = 2;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ── Adaptive 256-colour palette (median cut) ────────────────────────────
  // A fixed RGB cube wastes most of its 252 entries on colours this scene never uses and
  // gives the tree only a handful of greens. Sampling the real frames and cutting the
  // weighted colour cloud gives far cleaner gradients, skin/gold tones and highlights.
  function histogramFromFrame(rgba, histogram) {
    let p = 0;
    for (let y = 0; y < H; y += SAMPLE_STEP) {
      for (let x = 0; x < W; x += SAMPLE_STEP) {
        p = (y * W + x) * 4;
        const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
        const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
        const weight = 1 + (hi > 96 ? 1 : 0) + (hi - lo > 42 ? 1 : 0);
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        histogram.count[key] += weight;
        histogram.sr[key] += r * weight;
        histogram.sg[key] += g * weight;
        histogram.sb[key] += b * weight;
      }
    }
    return histogram;
  }

  function buildAdaptivePalette(frames) {
    const histogram = {
      count: new Float32Array(32768), sr: new Float32Array(32768),
      sg: new Float32Array(32768), sb: new Float32Array(32768)
    };
    frames.forEach(frame => histogramFromFrame(frame, histogram));
    const entries = [];
    for (let i = 0; i < 32768; i++) {
      const count = histogram.count[i];
      if (count > 0) entries.push({ r: histogram.sr[i] / count, g: histogram.sg[i] / count, b: histogram.sb[i] / count, count });
    }
    if (entries.length <= 256) {
      const r = new Uint8Array(256), g = new Uint8Array(256), b = new Uint8Array(256);
      for (let i = 0; i < 256; i++) { const e = entries[i] || entries[entries.length - 1] || { r: 0, g: 0, b: 0 }; r[i] = Math.round(e.r); g[i] = Math.round(e.g); b[i] = Math.round(e.b); }
      return { r, g, b, n: Math.max(1, entries.length) };
    }

    function stats(box) {
      let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
      for (const e of box.entries) {
        if (e.r < minR) minR = e.r; if (e.r > maxR) maxR = e.r;
        if (e.g < minG) minG = e.g; if (e.g > maxG) maxG = e.g;
        if (e.b < minB) minB = e.b; if (e.b > maxB) maxB = e.b;
      }
      const rng = [maxR - minR, maxG - minG, maxB - minB];
      const channel = rng[0] >= rng[1] && rng[0] >= rng[2] ? 'r' : rng[1] >= rng[2] ? 'g' : 'b';
      box.range = Math.max(rng[0], rng[1], rng[2]);
      box.channel = channel;
    }

    let boxes = [{ entries, total: entries.reduce((sum, e) => sum + e.count, 0) }];
    stats(boxes[0]);
    while (boxes.length < 256) {
      let pick = -1, best = -1;
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (box.entries.length < 2 || box.range < 1) continue;
        const score = box.total * (box.range + 1);
        if (score > best) { best = score; pick = i; }
      }
      if (pick < 0) break;
      const box = boxes.splice(pick, 1)[0];
      const channel = box.channel;
      box.entries.sort((a, b) => a[channel] - b[channel]);
      const half = box.total / 2;
      let acc = 0, split = 0;
      for (let i = 0; i < box.entries.length - 1; i++) {
        acc += box.entries[i].count;
        split = i + 1;
        if (acc >= half) break;
      }
      split = clamp(split, 1, box.entries.length - 1);
      const makeBox = list => {
        const next = { entries: list, total: list.reduce((sum, e) => sum + e.count, 0) };
        stats(next);
        return next;
      };
      boxes.push(makeBox(box.entries.slice(0, split)), makeBox(box.entries.slice(split)));
    }
    boxes.sort((a, b) => b.total - a.total);
    const r = new Uint8Array(256), g = new Uint8Array(256), b = new Uint8Array(256);
    const n = Math.min(256, boxes.length);
    for (let i = 0; i < n; i++) {
      let sr = 0, sg = 0, sb = 0, total = 0;
      for (const e of boxes[i].entries) { sr += e.r * e.count; sg += e.g * e.count; sb += e.b * e.count; total += e.count; }
      r[i] = Math.round(sr / total); g[i] = Math.round(sg / total); b[i] = Math.round(sb / total);
    }
    for (let i = n; i < 256; i++) { r[i] = r[n - 1]; g[i] = g[n - 1]; b[i] = b[n - 1]; }
    return { r, g, b, n };
  }

  function createPaletteMapper(pal) {
    const lut = new Uint8Array(32768);
    const pr = pal.r, pg = pal.g, pb = pal.b, n = pal.n;
    for (let key = 0; key < 32768; key++) {
      const r = ((key >> 10) & 31) * 8 + 4;
      const g = ((key >> 5) & 31) * 8 + 4;
      const b = (key & 31) * 8 + 4;
      let best = 0, bestD = 0x7fffffff;
      for (let i = 0; i < n; i++) {
        const dr = r - pr[i], dg = g - pg[i], db = b - pb[i];
        // Weighted Euclidean distance approximates perceived luminance differences.
        const d = dr * dr * 2 + dg * dg * 3 + db * db;
        if (d < bestD) { bestD = d; best = i; }
      }
      lut[key] = best;
    }
    return { lut, r: pr, g: pg, b: pb, n };
  }

  // Floyd–Steinberg error diffusion, kept in the RGB domain before the palette lookup.
  // At 720 × 960 the ordered dither looked like fine pepper; error diffusion is smoother
  // and keeps the tiny 3D ornaments crisp when the image is viewed on a phone.
  function quantizeFrame(rgba, mapper, out) {
    out = out || new Uint8Array(W * H);
    const lut = mapper.lut, pr = mapper.r, pg = mapper.g, pb = mapper.b;
    const stride = W * 3;
    let cur = new Float32Array(stride), next = new Float32Array(stride);
    const strength = 0.78;
    for (let y = 0; y < H; y++) {
      const rowP = y * W * 4, rowO = y * W;
      for (let x = 0; x < W; x++) {
        const p = rowP + x * 4, ei = x * 3;
        let r = rgba[p] + cur[ei], g = rgba[p + 1] + cur[ei + 1], b = rgba[p + 2] + cur[ei + 2];
        r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
        const idx = lut[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)];
        out[rowO + x] = idx;
        const er = (r - pr[idx]) * strength, eg = (g - pg[idx]) * strength, eb = (b - pb[idx]) * strength;
        if (x < W - 1) {
          cur[ei + 3] += er * 7 / 16; cur[ei + 4] += eg * 7 / 16; cur[ei + 5] += eb * 7 / 16;
        }
        if (y < H - 1) {
          if (x > 0) { next[ei - 3] += er * 3 / 16; next[ei - 2] += eg * 3 / 16; next[ei - 1] += eb * 3 / 16; }
          next[ei] += er * 5 / 16; next[ei + 1] += eg * 5 / 16; next[ei + 2] += eb * 5 / 16;
          if (x < W - 1) { next[ei + 3] += er * 1 / 16; next[ei + 4] += eg * 1 / 16; next[ei + 5] += eb * 1 / 16; }
        }
      }
      const swap = cur; cur = next; next = swap; next.fill(0);
    }
    return out;
  }

  // ── GIF LZW encoder ─────────────────────────────────────────────────────
  // 20-bit hash key (prefix code << 8 | byte). A stamped typed-array dictionary avoids
  // millions of temporary Map entries at HD resolution and keeps the recorder responsive.
  function createLzwCoder() {
    const SIZE = 1 << 20;
    const marks = new Uint32Array(SIZE), values = new Uint16Array(SIZE);
    let generation = 0;
    return function encode(indices) {
      const bytes = new Uint8Array(indices.length * 2 + 2048);
      let used = 0, bitBuffer = 0, bitCount = 0, codeSize = 9, nextCode = 258;
      const MIN = 8, CLEAR = 256, EOI = 257;
      generation++;
      if (generation >= 0xffffffff) { marks.fill(0); generation = 1; }
      let gen = generation;
      const reset = () => { gen = ++generation; codeSize = 9; nextCode = 258; };
      const emit = code => {
        bitBuffer |= code << bitCount; bitCount += codeSize;
        while (bitCount >= 8) { bytes[used++] = bitBuffer & 255; bitBuffer >>>= 8; bitCount -= 8; }
      };
      emit(CLEAR);
      let prefix = indices[0] | 0;
      for (let i = 1; i < indices.length; i++) {
        const ch = indices[i] | 0, key = (prefix << 8) | ch;
        if (marks[key] === gen) { prefix = values[key]; continue; }
        emit(prefix);
        if (nextCode < 4096) {
          marks[key] = gen; values[key] = nextCode++;
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emit(CLEAR); reset();
        }
        prefix = ch;
      }
      emit(prefix); emit(EOI);
      if (bitCount > 0) bytes[used++] = bitBuffer & 255;

      const blockCount = Math.ceil(used / 255);
      const out = new Uint8Array(1 + used + blockCount + 1);
      let cursor = 0; out[cursor++] = MIN;
      for (let i = 0; i < used; i += 255) {
        const len = Math.min(255, used - i); out[cursor++] = len;
        out.set(bytes.subarray(i, i + len), cursor); cursor += len;
      }
      out[cursor] = 0;
      return out;
    };
  }

  function frameControlAndDescriptor(delayCs) {
    return Uint8Array.from([
      0x21, 0xF9, 0x04, 0x04, delayCs & 255, (delayCs >> 8) & 255, 0x00, 0x00,
      0x2C, 0, 0, 0, 0, W & 255, (W >> 8) & 255, H & 255, (H >> 8) & 255, 0x00
    ]);
  }

  function buildGifHeader(palette) {
    const table = new Uint8Array(768);
    for (let i = 0; i < 256; i++) { table[i * 3] = palette.r[i]; table[i * 3 + 1] = palette.g[i]; table[i * 3 + 2] = palette.b[i]; }
    return [
      Uint8Array.from([71, 73, 70, 56, 57, 97]), // GIF89a
      Uint8Array.from([W & 255, (W >> 8) & 255, H & 255, (H >> 8) & 255, 0xF7, 0x00, 0x00]),
      table,
      Uint8Array.from([0x21, 0xFF, 0x0B, 78, 69, 84, 83, 67, 65, 80, 69, 50, 46, 48, 0x03, 0x01, 0x00, 0x00, 0x00])
    ];
  }

  function makeBackground(profile) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1440;
    const ctx = c.getContext('2d'); window.SnowTree.paintExportBackground(ctx, profile); return c;
  }

  function makeForeground(profile) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1440;
    const ctx = c.getContext('2d'); window.SnowThreeTree._composeExportText(ctx, profile); return c;
  }

  function nextFrame() { return new Promise(resolve => requestAnimationFrame(resolve)); }
  async function waitUntil(timestamp) { while (performance.now() < timestamp) await nextFrame(); }

  class MotionCardRecorder {
    constructor() { this.lastResult = null; }
    supported() { return !!(window.SnowThreeTree && window.SnowThreeTree.supported); }

    async record(profile, options) {
      options = options || {};
      const threeTree = window.SnowThreeTree;
      if (!this.supported() || !threeTree.visible) {
        const err = new Error('当前浏览器暂不支持生成动态贺卡'); err.code = 'UNSUPPORTED'; throw err;
      }
      const els = {
        overlay: document.getElementById('motion-export'), preview: document.getElementById('motion-preview'),
        time: document.getElementById('motion-time'), status: document.getElementById('motion-status'),
        fill: document.getElementById('motion-fill'), cancel: document.getElementById('motion-cancel')
      };
      const canvas = els.preview, ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
      canvas.width = W; canvas.height = H;
      els.overlay.hidden = false; els.overlay.setAttribute('aria-hidden', 'false');
      els.cancel.disabled = false; els.fill.style.width = '0%'; els.time.textContent = `0.0 / ${DURATION.toFixed(1)}s`;
      els.status.textContent = '正在准备高清调色板…';
      document.documentElement.classList.add('is-recording-card');

      const background = makeBackground(profile), foreground = makeForeground(profile);
      // Compose against the same 1080 × 1440 art direction as the still card, scaled 2/3 for HD GIF.
      const artScale = W / 1080;
      const layout = { x: 118 * artScale, y: 55 * artScale, w: 844 * artScale, h: 946 * artScale };
      let cancelled = false, cleaned = false;
      const cancelHandler = () => { cancelled = true; els.cancel.disabled = true; els.status.textContent = '正在取消…'; };
      els.cancel.addEventListener('click', cancelHandler);
      const abort = () => { const err = new Error('已取消'); err.name = 'AbortError'; return err; };
      const stage = name => { if (options.onStage) { try { options.onStage(name); } catch (_) {} } };
      const cleanup = () => {
        if (cleaned) return; cleaned = true;
        els.cancel.removeEventListener('click', cancelHandler);
        try { threeTree.endRecording(); } catch (_) {}
        document.documentElement.classList.remove('is-recording-card');
        els.overlay.hidden = true; els.overlay.setAttribute('aria-hidden', 'true');
      };
      const paintFrame = frame => {
        const elapsed = frame / FPS;
        ctx.drawImage(background, 0, 0, W, H);
        threeTree.renderRecordingFrame(elapsed, 4.35 + elapsed, { loop: true, duration: DURATION });
        ctx.drawImage(threeTree.canvas, 0, 0, W, H);
        ctx.drawImage(foreground, 0, 0, W, H);
        return ctx.getImageData(0, 0, W, H).data;
      };

      try {
        threeTree.beginRecording(W, H, layout);
        const startedAt = performance.now();
        const diag = { frames: [], paletteMs: 0, totalMs: 0 };
        this._diag = diag;
        stage('recording-started');
        // Sample three evenly spaced real frames for a palette tailored to this tree.
        const sampleFrames = [0, Math.round(FRAME_COUNT * 0.34), Math.round(FRAME_COUNT * 0.68)];
        const samples = [];
        for (const frame of sampleFrames) {
          if (cancelled) throw abort();
          stage('sample-' + frame);
          samples.push(paintFrame(frame));
          await nextFrame();
        }
        if (cancelled) throw abort();
        const palette = buildAdaptivePalette(samples);
        const mapper = createPaletteMapper(palette);
        diag.paletteMs = Math.round(performance.now() - startedAt);
        stage('palette-ready-' + palette.n + '-' + diag.paletteMs + 'ms');
        const chunks = buildGifHeader(palette);
        const frameHead = frameControlAndDescriptor(DELAY_CS);
        const encode = createLzwCoder();
        const indices = new Uint8Array(W * H);
        let checkedAt = performance.now();
        for (let frame = 0; frame < FRAME_COUNT; frame++) {
          if (cancelled) throw abort();
          await waitUntil(startedAt + frame * 1000 / FPS);
          if (frame > 0) await nextFrame(); // let the live preview paint before reading pixels
          if (cancelled) throw abort();
          stage('frame-' + frame + '-start');
          const tPaint = performance.now();
          const rgba = paintFrame(frame);
          const tQuant = performance.now();
          stage('frame-' + frame + '-painted-' + Math.round(tQuant - tPaint) + 'ms');
          quantizeFrame(rgba, mapper, indices);
          const tEncode = performance.now();
          stage('frame-' + frame + '-quantized-' + Math.round(tEncode - tQuant) + 'ms');
          chunks.push(frameHead, encode(indices));
          diag.frames.push({ paint: Math.round(tQuant - tPaint), quant: Math.round(tEncode - tQuant), encode: Math.round(performance.now() - tEncode) });
          stage('frame-' + frame + '-done');
          const ratio = (frame + 1) / FRAME_COUNT, shown = Math.min(DURATION, ratio * DURATION);
          els.fill.style.width = `${(ratio * 100).toFixed(1)}%`;
          els.time.textContent = `${shown.toFixed(1)} / ${DURATION.toFixed(1)}s`;
          els.status.textContent = shown < 0.9 ? '高清渲染中 · 枝叶与挂件正在缓缓旋转…' : shown < 2.0 ? '高清渲染中 · 灯串与选择徽章正在闪烁…' : shown < DURATION ? '高清渲染中 · 树顶正在回应一个愿望…' : '正在封装 720×960 高清动态贺卡…';
          if (options.onProgress) options.onProgress(ratio);
          if (performance.now() - checkedAt > 250) { checkedAt = performance.now(); await nextFrame(); }
        }
        chunks.push(Uint8Array.from([0x3B]));
        const blob = new Blob(chunks, { type: 'image/gif' });
        if (!blob.size) throw new Error('生成的动态贺卡内容为空');
        const result = {
          blob, mime: 'image/gif', extension: 'gif', duration: DURATION, fps: FPS,
          frames: FRAME_COUNT, width: W, height: H, size: blob.size, paletteColors: palette.n
        };
        this.lastResult = result; document.body.dataset.motionResult = `gif:${blob.size}`;
        diag.totalMs = Math.round(performance.now() - startedAt);
        cleanup();
        return result;
      } catch (error) {
        cleanup();
        throw error;
      }
    }
  }

  const recorder = new MotionCardRecorder();
  recorder._internals = { buildAdaptivePalette, createPaletteMapper, quantizeFrame, createLzwCoder, W, H, FPS, FRAME_COUNT };
  window.SnowMotionCard = recorder;
})();
