(function () {
  'use strict';

  // 360×480 / 12fps / 42 frames produces a lightweight, universally shareable 3.5s animated GIF.
  const W = 360, H = 480, FPS = 12, FRAME_COUNT = 42, DURATION = FRAME_COUNT / FPS;
  const DELAY_CS = Math.round(100 / FPS);
  const TAU = Math.PI * 2;
  const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // 6 × 7 × 6 = 252 palette colors with four unused slots for black.
  const PALETTE = new Uint8Array(256 * 3);
  for (let r = 0; r < 6; r++) for (let g = 0; g < 7; g++) for (let b = 0; b < 6; b++) {
    const idx = (r * 7 + g) * 6 + b;
    PALETTE[idx * 3] = Math.round(r * 255 / 5);
    PALETTE[idx * 3 + 1] = Math.round(g * 255 / 6);
    PALETTE[idx * 3 + 2] = Math.round(b * 255 / 5);
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function quantize(rgba, width, height) {
    const out = new Uint8Array(width * height);
    const rStep = 255 / 5, gStep = 255 / 6, bStep = 255 / 5;
    const ditherStrength = 0.62;
    let p = 0, o = 0;
    for (let y = 0; y < height; y++) {
      const brow = (y & 3) * 4;
      for (let x = 0; x < width; x++, p += 4, o++) {
        const t = ((BAYER4[brow + (x & 3)] + 0.5) / 16 - 0.5) * ditherStrength;
        const r = clamp(Math.round((rgba[p] + t * rStep) / rStep), 0, 5);
        const g = clamp(Math.round((rgba[p + 1] + t * gStep) / gStep), 0, 6);
        const b = clamp(Math.round((rgba[p + 2] + t * bStep) / bStep), 0, 5);
        out[o] = (r * 7 + g) * 6 + b;
      }
    }
    return out;
  }

  function lzwFrame(indices) {
    const bytes = [];
    let bitBuffer = 0, bitCount = 0, codeSize = 9, nextCode = 258;
    let dictionary = new Map();
    const MIN = 8, CLEAR = 256, EOI = 257;
    const emit = code => {
      bitBuffer |= code << bitCount; bitCount += codeSize;
      while (bitCount >= 8) { bytes.push(bitBuffer & 255); bitBuffer >>>= 8; bitCount -= 8; }
    };
    const reset = () => { dictionary = new Map(); codeSize = 9; nextCode = 258; };
    emit(CLEAR);
    let prefix = indices[0] | 0;
    for (let i = 1; i < indices.length; i++) {
      const ch = indices[i] | 0, key = (prefix << 8) | ch, found = dictionary.get(key);
      if (found !== undefined) { prefix = found; continue; }
      emit(prefix);
      if (nextCode < 4096) {
        dictionary.set(key, nextCode++);
        // GIF decoders grow their table one code behind the encoder; bump after the boundary code.
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(CLEAR); reset();
      }
      prefix = ch;
    }
    emit(prefix); emit(EOI);
    if (bitCount > 0) bytes.push(bitBuffer & 255);

    const blockCount = Math.ceil(bytes.length / 255);
    const out = new Uint8Array(1 + bytes.length + blockCount + 1);
    let cursor = 0; out[cursor++] = MIN;
    for (let i = 0; i < bytes.length; i += 255) {
      const len = Math.min(255, bytes.length - i); out[cursor++] = len;
      for (let j = 0; j < len; j++) out[cursor++] = bytes[i + j];
    }
    out[cursor] = 0;
    return out;
  }

  function frameControlAndDescriptor(delayCs) {
    return Uint8Array.from([
      0x21, 0xF9, 0x04, 0x04, delayCs & 255, (delayCs >> 8) & 255, 0x00, 0x00,
      0x2C, 0, 0, 0, 0, W & 255, (W >> 8) & 255, H & 255, (H >> 8) & 255, 0x00
    ]);
  }

  function buildGifHeader() {
    const chunks = [];
    chunks.push(Uint8Array.from([71, 73, 70, 56, 57, 97])); // GIF89a
    chunks.push(Uint8Array.from([W & 255, (W >> 8) & 255, H & 255, (H >> 8) & 255, 0xF7, 0x00, 0x00]));
    chunks.push(PALETTE);
    chunks.push(Uint8Array.from([
      0x21, 0xFF, 0x0B, 78, 69, 84, 83, 67, 65, 80, 69, 50, 46, 48,
      0x03, 0x01, 0x00, 0x00, 0x00
    ]));
    return chunks;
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
      els.cancel.disabled = false; els.fill.style.width = '0%'; els.time.textContent = `0.0 / ${DURATION.toFixed(1)}s`; els.status.textContent = '3D 树正在缓缓旋转…';
      document.documentElement.classList.add('is-recording-card');

      const background = makeBackground(profile), foreground = makeForeground(profile);
      const chunks = buildGifHeader();
      const frameHead = frameControlAndDescriptor(DELAY_CS);
      const layout = { x: 118 / 3, y: 55 / 3, w: 844 / 3, h: 946 / 3 };
      let cancelled = false, cleaned = false;
      const cancelHandler = () => { cancelled = true; els.cancel.disabled = true; els.status.textContent = '正在取消…'; };
      els.cancel.addEventListener('click', cancelHandler);
      const cleanup = () => {
        if (cleaned) return; cleaned = true;
        els.cancel.removeEventListener('click', cancelHandler);
        try { threeTree.endRecording(); } catch (_) {}
        document.documentElement.classList.remove('is-recording-card');
        els.overlay.hidden = true; els.overlay.setAttribute('aria-hidden', 'true');
      };

      try {
        threeTree.beginRecording(W, H, layout);
        const startedAt = performance.now();
        for (let frame = 0; frame < FRAME_COUNT; frame++) {
          if (cancelled) { const err = new Error('已取消'); err.name = 'AbortError'; throw err; }
          await waitUntil(startedAt + frame * 1000 / FPS);
          if (frame > 0) await nextFrame(); // Let the live preview paint before reading pixels.
          const elapsed = frame / FPS;
          ctx.drawImage(background, 0, 0, W, H);
          threeTree.renderRecordingFrame(elapsed, 4.35 + elapsed, { loop: true, duration: DURATION });
          ctx.drawImage(threeTree.canvas, 0, 0, W, H);
          ctx.drawImage(foreground, 0, 0, W, H);
          const rgba = ctx.getImageData(0, 0, W, H).data;
          const indices = quantize(rgba, W, H);
          chunks.push(frameHead, lzwFrame(indices));
          const ratio = (frame + 1) / FRAME_COUNT, shown = Math.min(DURATION, ratio * DURATION);
          els.fill.style.width = `${(ratio * 100).toFixed(1)}%`;
          els.time.textContent = `${shown.toFixed(1)} / ${DURATION.toFixed(1)}s`;
          els.status.textContent = shown < 1.0 ? '3D 树正在缓缓旋转…' : shown < 2.3 ? '灯串与选择徽章正在闪烁…' : shown < 3.5 ? '树顶正在回应一个愿望…' : '正在封装动态贺卡…';
          if (options.onProgress) options.onProgress(ratio);
          await nextFrame();
        }
        chunks.push(Uint8Array.from([0x3B]));
        const blob = new Blob(chunks, { type: 'image/gif' });
        if (!blob.size) throw new Error('生成的动态贺卡内容为空');
        const result = { blob, mime: 'image/gif', extension: 'gif', duration: DURATION, frames: FRAME_COUNT, width: W, height: H, size: blob.size };
        this.lastResult = result; document.body.dataset.motionResult = `gif:${blob.size}`;
        cleanup();
        return result;
      } catch (error) {
        cleanup();
        throw error;
      }
    }
  }

  window.SnowMotionCard = new MotionCardRecorder();
})();
