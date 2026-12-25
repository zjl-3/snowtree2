(function () {
  'use strict';

  const { CARRIERS, QUESTIONS } = window.SnowData;
  const Icons = window.SnowIcons;
  const Tree = window.SnowTree;
  const SceneLib = window.SnowScene;
  const Music = window.SnowMusic;
  const ThreeTree = window.SnowThreeTree;
  const Motion = window.SnowMotionCard;

  const STAGE_COLORS = ['#8fe7ff', '#ffd99b', '#8de8ff', '#ffb6cb', '#ffe283'];
  const STAGE_ICONS = {
    snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="m9.7 4.4 2.3 2.2 2.3-2.2M9.7 19.6l2.3-2.2 2.3 2.2M4.2 10.3l2.8-.7-.5-2.8M19.8 13.7l-2.8.7.5 2.8M4.2 13.7l2.8.7-.5 2.8M19.8 10.3l-2.8-.7.5-2.8"/></svg>',
    plane: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18.2 21 5.8l-5.8 12.7-4.1-3.8L3 18.2ZM21 5.8 11.1 14.7l1.2 3"/></svg>',
    bubble: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="13" r="7.2"/><path d="M7.7 10.7c.7-1.8 2.3-3 4.2-3.2M18.2 3.7l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5.5-1.4Z"/></svg>',
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h16v10H4V10ZM3 6.7h18V10H3V6.7ZM12 6.7V20"/><path d="M12 6.7C8.4 6.7 7.3 3 9.5 2.5c1.9-.4 2.5 2.8 2.5 4.2.1-1.4.7-4.6 2.6-4.2 2.2.5 1.1 4.2-2.6 4.2Z"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2.8 2.6 6.1 6.6.6-5 4.4 1.5 6.5-5.7-3.5-5.7 3.5 1.5-6.5-5-4.4 6.6-.6L12 2.8Z"/></svg>'
  };

  const $ = id => document.getElementById(id);
  const els = {
    canvas: $('scene-canvas'), prelude: $('prelude'), startBtn: $('start-btn'),
    journey: $('journey'), currentStep: $('current-step'), progressSteps: $('progress-steps'), progressFill: $('progress-fill'),
    questionCard: $('question-card'), stageGlyph: $('stage-glyph'), stageLabel: $('stage-label'), questionTitle: $('question-title'), questionHint: $('question-hint'),
    playfield: $('playfield'), optionsLayer: $('options-layer'),
    finale: $('finale'), resultCard: document.querySelector('.result-card'), treeSerial: $('tree-serial'), treeVibe: $('tree-vibe'), treeTitle: $('tree-title'), treeBlessing: $('tree-blessing'), choiceTrail: $('choice-trail'),
    downloadBtn: $('download-btn'), motionBtn: $('motion-btn'), shareBtn: $('share-btn'), restartBtn: $('restart-btn'),
    musicBtn: $('music-toggle'), toast: $('toast'), srStatus: $('sr-status')
  };

  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const state = {
    mode: 'prelude', stage: 0, answers: [], locked: true, runId: 0,
    particles: [], fly: null, arena: { w: 0, h: 0, left: 0, top: 0, mobile: false, slots: [] },
    pointer: { x: -999, y: -999, active: false }, profile: null, artworkPromise: null,
    timers: new Set(), toastTimer: 0, exportBusy: false, started: false,
    use3D: false, wishTap: null
  };

  const scene = new SceneLib.SceneRenderer(els.canvas);
  scene.setPrelude();
  state.use3D = !!(ThreeTree && ThreeTree.supported);
  scene.externalTree = state.use3D;
  if (ThreeTree) ThreeTree.onAnswerPick = rec => {
    if (!rec) return;
    const question = QUESTIONS[rec.answerIndex];
    const answer = question && question.answers.find(a => a.id === rec.id);
    if (!answer) return;
    const tags = ['愿望', '假期', '奇怪伙伴', '给明年的礼物', '树的模样'];
    showToast(`${tags[rec.answerIndex] || '答案'} · ${answer.label}`, 3000);
    announce(`你接住的答案是：${answer.label}。`);
  };

  function reduced() { return !!motionQuery.matches; }
  function timing() {
    const r = reduced();
    return {
      transition: r ? 760 : 2350,
      lastTransition: r ? 760 : 2100,
      prepareRatio: r ? 0.46 : 0.61,
      fly: r ? 180 : 630,
      reveal: r ? 1000 : 3400,
      threeDelay: r ? 140 : 1280,
      threeGrow: r ? 850 : 4700,
      preludeOut: r ? 20 : 560,
      journeyLead: r ? 20 : 260,
      restartLead: r ? 20 : 170
    };
  }

  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function announce(text) { els.srStatus.textContent = ''; window.setTimeout(() => { els.srStatus.textContent = text; }, 20); }

  function showToast(text, duration) {
    window.clearTimeout(state.toastTimer);
    els.toast.textContent = text;
    els.toast.classList.add('is-visible');
    state.toastTimer = window.setTimeout(() => els.toast.classList.remove('is-visible'), duration || 2800);
  }

  function setupMusic() {
    if (!Music || !els.musicBtn) return;
    if (!Music.supported) {
      els.musicBtn.hidden = true;
      return;
    }
    Music.subscribe(snapshot => {
      els.musicBtn.classList.toggle('is-on', snapshot.enabled);
      els.musicBtn.classList.toggle('is-playing', snapshot.playing);
      els.musicBtn.setAttribute('aria-pressed', String(snapshot.enabled));
      const label = snapshot.enabled ? '关闭背景音乐' : '开启背景音乐';
      els.musicBtn.setAttribute('aria-label', label);
      els.musicBtn.title = label;
    });
    els.musicBtn.addEventListener('click', () => {
      const enabled = Music.toggle();
      showToast(enabled ? '背景音乐已开启' : '背景音乐已关闭', 1700);
    });
    const unlock = () => Music.unlock();
    window.addEventListener('pointerdown', unlock, { capture: true, once: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, once: true });
  }

  function schedule(fn, delay, runId) {
    const id = window.setTimeout(() => {
      state.timers.delete(id);
      if (runId == null || runId === state.runId) fn();
    }, delay);
    state.timers.add(id);
    return id;
  }

  function clearTimers() {
    state.timers.forEach(id => window.clearTimeout(id));
    state.timers.clear();
  }

  function createProgress() {
    els.progressSteps.innerHTML = QUESTIONS.map((q, i) => `<span class="progress-step" data-step="${i}" title="${CARRIERS[i].name}" style="--step-color:${STAGE_COLORS[i]}"><span class="sr-only">第 ${i + 1} 站：${CARRIERS[i].name}</span></span>`).join('');
  }

  function updateProgress(index, completed, accent) {
    const stepEls = Array.from(els.progressSteps.children);
    stepEls.forEach((el, i) => {
      const isDone = completed ? i <= index : i < index;
      const isCurrent = !completed && i === index;
      el.classList.toggle('is-done', isDone);
      el.classList.toggle('is-current', isCurrent);
      if (isDone) el.style.setProperty('--step-color', (state.answers[i] && state.answers[i].accent) || (i === index && accent) || STAGE_COLORS[i]);
      else if (isCurrent) el.style.setProperty('--step-color', (i === index && accent) || STAGE_COLORS[i]);
      else el.style.setProperty('--step-color', STAGE_COLORS[i]);
      el.style.transform = isCurrent ? 'scale(1.22)' : isDone ? 'scale(0.98)' : '';
    });
    const pct = completed ? (index + 1) / QUESTIONS.length * 100 : index / QUESTIONS.length * 100;
    els.progressFill.style.width = pct.toFixed(1) + '%';
    els.currentStep.textContent = String(Math.min(QUESTIONS.length, index + 1)).padStart(2, '0');
  }

  function prepareQuestion(index, animate) {
    const q = QUESTIONS[index], carrier = CARRIERS[index];
    const ordinals = ['一', '二', '三', '四', '五'];
    els.journey.dataset.stage = String(index);
    els.questionCard.style.setProperty('--question-accent', STAGE_COLORS[index]);
    els.stageGlyph.innerHTML = STAGE_ICONS[carrier.key] || '';
    els.stageLabel.textContent = `第${ordinals[index]}站 · ${carrier.name} · ${carrier.en}`;
    els.questionTitle.textContent = q.prompt;
    els.questionHint.textContent = carrier.hint;
    els.questionCard.classList.remove('is-leaving', 'is-entering');
    if (animate) {
      void els.questionCard.offsetWidth;
      els.questionCard.classList.add('is-entering');
    }
    updateProgress(index, false);
  }

  function clearArena() {
    state.fly = null;
    state.particles.forEach(p => { if (p.el && p.el.parentNode) p.el.parentNode.removeChild(p.el); });
    state.particles = [];
    els.optionsLayer.innerHTML = '';
  }

  function clearOptionsDom() {
    clearArena();
  }

  function getSlots(w, h) {
    if (h < 320) {
      return [[0.11, 0.36], [0.31, 0.68], [0.51, 0.28], [0.71, 0.68], [0.90, 0.36]];
    }
    if (w < 620) {
      return [[0.25, 0.145], [0.73, 0.275], [0.30, 0.465], [0.71, 0.645], [0.30, 0.845]];
    }
    return [[0.18, 0.26], [0.46, 0.15], [0.75, 0.28], [0.34, 0.73], [0.67, 0.80]];
  }

  function spawnOptions(index) {
    if (state.mode !== 'journey' && state.mode !== 'starting') return;
    clearArena();
    const q = QUESTIONS[index];
    q.answers.forEach((answer, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option is-new';
      btn.dataset.id = answer.id;
      btn.dataset.index = String(i);
      btn.style.setProperty('--accent', answer.accent);
      btn.style.setProperty('--i', String(i));
      btn.style.setProperty('--leave-delay', `${i * 24}ms`);
      btn.style.transform = 'translate3d(-999px,-999px,0)';
      btn.setAttribute('aria-label', `接住答案：${answer.label}`);
      btn.innerHTML = `<span class="option-inner"><span class="option-icon">${Icons.get(answer.icon)}</span><span class="option-label">${answer.label}</span></span>`;
      const p = { el: btn, answer, index: i, w: 150, h: 60, x: -999, y: -999, hover: false, hoverK: 0, selected: false };
      btn.addEventListener('click', () => chooseAnswer(index, answer));
      btn.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') p.hover = true; });
      btn.addEventListener('pointerleave', () => { p.hover = false; });
      btn.addEventListener('focus', () => { p.hover = true; });
      btn.addEventListener('blur', () => { p.hover = false; });
      els.optionsLayer.appendChild(btn);
      state.particles.push(p);
    });
    // A short layout tick keeps spawning reliable even in background tabs where rAF is throttled.
    window.setTimeout(() => {
      if (state.mode !== 'journey') return;
      initArenaParticles(false);
      state.locked = false;
      announce(`${QUESTIONS[index].prompt}。请从五个漂浮的答案中接住一个。`);
      window.setTimeout(() => {
        state.particles.forEach(item => item.el.classList.remove('is-new'));
      }, reduced() ? 40 : 1050);
    }, reduced() ? 0 : 24);
  }

  function initArenaParticles(preserveState) {
    if (!state.particles.length) return;
    const rect = els.optionsLayer.getBoundingClientRect();
    const w = Math.max(280, els.optionsLayer.clientWidth);
    const h = Math.max(240, els.optionsLayer.clientHeight);
    const slots = getSlots(w, h);
    state.arena = { w, h, left: rect.left, top: rect.top, mobile: w < 620, slots };
    const rng = mulberry32(((Date.now() & 0xffffffff) ^ ((state.stage + 1) * 2654435761) ^ (state.runId * 1597334677)) >>> 0);
    const m = reduced() ? 0.26 : 1;
    state.particles.forEach((p, i) => {
      p.w = p.el.offsetWidth || 150; p.h = p.el.offsetHeight || 60;
      const slot = slots[i % slots.length];
      const marginX = w < 400 ? 9 : 14, marginY = 8;
      p.baseX = clamp(slot[0] * w - p.w / 2, marginX, Math.max(marginX, w - p.w - marginX));
      p.baseY = clamp(slot[1] * h - p.h / 2, marginY, Math.max(marginY, h - p.h - marginY));
      p.x = p.baseX; p.y = p.baseY; p.selected = false;
      p.depth = 0.12 + rng() * 0.88;
      p.depthScale = 0.935 + p.depth * 0.085;
      p.alpha = 0.90 + p.depth * 0.10;
      p.ampX = Math.min(w * 0.052, 38) * (0.72 + rng() * 0.50) * m;
      p.ampY = Math.min(h * 0.070, 29) * (0.76 + rng() * 0.48) * m;
      p.fx = 0.62 + rng() * 0.42;
      p.fy = 0.68 + rng() * 0.44;
      p.f2 = 1.33 + rng() * 0.56;
      p.phase = rng() * Math.PI * 2;
      p.phase2 = rng() * Math.PI * 2;
      p.rotAmp = (3.4 + rng() * 3.4) * (reduced() ? 0.35 : 1);
      p.rot = Math.sin(p.phase) * p.rotAmp;
      p.hover = false; p.hoverK = 0;
      p.el.style.opacity = String(p.alpha);
      p.el.style.zIndex = String(Math.round(p.depth * 18) + 1);
      p.el.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0) rotate(${p.rot.toFixed(2)}deg) scale(${p.depthScale.toFixed(3)})`;
    });
    resolveCollisions(state.particles, w, h);
    paintParticles(reduced() ? performance.now() / 1000 : performance.now() / 1000);
  }

  function resolveCollisions(parts, w, h) {
    // Extra clearance accounts for the rotated visual bounds of moving cards, not just their layout boxes.
    const padX = w < 420 ? 18 : 16;
    const padY = w < 420 ? 15 : 10;
    for (let iteration = 0; iteration < 4; iteration++) {
      for (let i = 0; i < parts.length; i++) {
        const a = parts[i];
        for (let j = i + 1; j < parts.length; j++) {
          const b = parts[j];
          const acx = a.x + a.w / 2, acy = a.y + a.h / 2;
          const bcx = b.x + b.w / 2, bcy = b.y + b.h / 2;
          const dx = bcx - acx, dy = bcy - acy;
          const overlapX = (a.w + b.w) / 2 + padX - Math.abs(dx);
          const overlapY = (a.h + b.h) / 2 + padY - Math.abs(dy);
          if (overlapX > 0 && overlapY > 0) {
            if (overlapX < overlapY) {
              const sign = dx === 0 ? (i % 2 ? 1 : -1) : Math.sign(dx);
              const shift = overlapX * 0.515 * sign;
              a.x -= shift; b.x += shift;
            } else {
              const sign = dy === 0 ? (j % 2 ? 1 : -1) : Math.sign(dy);
              const shift = overlapY * 0.515 * sign;
              a.y -= shift; b.y += shift;
            }
          }
        }
      }
      for (let i = 0; i < parts.length; i++) {
        parts[i].x = clamp(parts[i].x, 8, w - parts[i].w - 8);
        parts[i].y = clamp(parts[i].y, 6, h - parts[i].h - 6);
      }
    }
  }

  function paintParticles(time) {
    state.particles.forEach(p => {
      p.rot = Math.sin(time * p.fy * 0.72 + p.phase2) * p.rotAmp;
      const hoverScale = p.depthScale * (1 + p.hoverK * 0.072);
      p.el.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0) rotate(${p.rot.toFixed(2)}deg) scale(${hoverScale.toFixed(3)})`;
      p.el.style.zIndex = String((p.hover || p.hoverK > 0.16 ? 58 : Math.round(p.depth * 18) + 1));
    });
  }

  let lastArenaNow = 0;
  function tickArena(now) {
    const dt = Math.min(0.05, lastArenaNow ? (now - lastArenaNow) / 1000 : 0.016);
    lastArenaNow = now;

    // The captured carrier arcs into the world's center; a canvas version takes over there.
    if (state.fly) {
      const f = state.fly, age = now - f.start, raw = clamp(age / f.duration, 0, 1), e = easeInOutCubic(raw);
      const x = f.fromX + (f.toX - f.fromX) * e + Math.sin(Math.PI * raw) * f.arcX;
      const y = f.fromY + (f.toY - f.fromY) * e - Math.sin(Math.PI * raw) * f.arcY;
      const alpha = 1 - smooth(clamp((raw - 0.70) / 0.30, 0, 1));
      const scale = f.scale * (1 + 0.24 * e);
      const rot = e * 10.5;
      f.p.el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      f.p.el.style.opacity = alpha.toFixed(3);
      if (raw >= 1) {
        f.p.el.style.visibility = 'hidden';
        state.fly = null;
      }
    }

    if (!state.locked && state.mode === 'journey' && state.particles.length && state.arena.w) {
      const time = now / 1000;
      const { w, h, left, top } = state.arena;
      const px = state.pointer.x - left, py = state.pointer.y - top;
      const parts = state.particles;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.hoverK += ((p.hover ? 1 : 0) - p.hoverK) * Math.min(1, dt * 13);
        let nx = p.baseX
          + Math.sin(time * p.fx + p.phase) * p.ampX
          + Math.sin(time * p.fx * p.f2 + p.phase2) * p.ampX * 0.28;
        let ny = p.baseY
          + Math.cos(time * p.fy + p.phase2) * p.ampY
          + Math.sin(time * p.fy * p.f2 * 0.83 + p.phase) * p.ampY * 0.25
          + Math.sin(time * 0.34 + p.phase) * Math.min(8, p.ampY * 0.28);

        // A soft pointer field nudges nearby answers away without making them jittery.
        if (state.pointer.active) {
          const cx = nx + p.w / 2, cy = ny + p.h / 2, dx = cx - px, dy = cy - py;
          const dist = Math.hypot(dx, dy), reach = Math.min(150, Math.max(105, w * 0.19));
          if (dist < reach && dist > 1) {
            const force = Math.pow(1 - dist / reach, 2) * Math.min(20, w * 0.045);
            nx += dx / dist * force; ny += dy / dist * force;
          }
        }
        p.x = clamp(nx, 8, w - p.w - 8);
        p.y = clamp(ny, 6, h - p.h - 6);
      }
      resolveCollisions(parts, w, h);
      paintParticles(time);
    }
    requestAnimationFrame(tickArena);
  }

  function chooseAnswer(stage, answer) {
    if (state.locked || state.mode !== 'journey' || stage !== state.stage) return;
    state.locked = true;
    state.mode = 'transition';
    state.answers[stage] = answer;

    const p = state.particles.find(item => item.answer.id === answer.id);
    if (!p) return;
    if (Music) Music.sfxSelect(stage);
    const t = timing();
    const now = performance.now();
    p.selected = true; p.hover = false;
    p.el.classList.remove('is-new');
    p.el.classList.add('is-selected');
    state.particles.forEach(item => {
      item.el.disabled = true;
      item.el.setAttribute('aria-disabled', 'true');
      if (item !== p) {
        item.hover = false;
        item.el.classList.add('is-dismissed');
        item.el.style.setProperty('--leave-delay', `${Math.abs(item.index - stage) * 28 + 25}ms`);
      }
    });

    // Target the same point used by the canvas transition.
    const viewCenterY = window.innerHeight * (window.innerWidth < 640 ? 0.435 : 0.45);
    const fromX = p.x, fromY = p.y;
    const toX = window.innerWidth * 0.5 - state.arena.left - p.w / 2;
    const toY = viewCenterY - state.arena.top - p.h / 2;
    state.fly = {
      p, start: now, duration: t.fly, fromX, fromY, toX, toY,
      arcX: (p.x < state.arena.w * 0.5 ? -1 : 1) * Math.min(62, state.arena.w * 0.10),
      arcY: Math.min(72, state.arena.h * 0.18), scale: p.depthScale
    };

    els.questionCard.classList.remove('is-entering');
    els.questionCard.classList.add('is-leaving');
    updateProgress(stage, true, answer.accent);
    announce(`已接住「${answer.label}」。选择正在化作下一段旅程。`);

    const isLast = stage === QUESTIONS.length - 1;
    const nextStage = stage + 1;
    const duration = isLast ? t.lastTransition : t.transition;
    const buttonRect = p.el.getBoundingClientRect();
    const origin = { x: buttonRect.left + buttonRect.width / 2, y: buttonRect.top + buttonRect.height / 2 };
    const runId = state.runId;

    if (!isLast) {
      schedule(() => {
        state.stage = nextStage;
        prepareQuestion(nextStage, true);
        scene.setStage(nextStage);
        if (Music) Music.setStage(nextStage);
      }, duration * t.prepareRatio, runId);
    }

    // The logical timeline is timer-driven so it still finishes if the browser throttles rAF in a background tab.
    schedule(() => {
      if (isLast) beginReveal(runId);
      else finishStage(nextStage, runId);
    }, duration, runId);

    scene.startTransition({
      from: stage, to: isLast ? 'energy' : nextStage, accent: answer.accent, glow: answer.glow,
      label: `你接住了「${answer.label}」`, origin, duration, answerId: answer.id
    });
  }

  function finishStage(nextStage, runId) {
    if (runId !== state.runId) return;
    state.stage = nextStage;
    state.mode = 'journey';
    state.fly = null;
    clearOptionsDom();
    scene.transition = null;
    scene.mode = 'journey';
    scene.setStage(nextStage);
    if (Music) Music.setStage(nextStage);
    els.questionCard.classList.remove('is-leaving', 'is-entering');
    updateProgress(nextStage, false);
    spawnOptions(nextStage);
  }

  function answerSignature(answers) {
    return answers.map(answer => answer && answer.id).filter(Boolean).join('.');
  }

  function readRestoreAnswers() {
    let raw = '';
    try {
      const params = new URLSearchParams(window.location.search);
      raw = params.get('tree') || '';
      if (!raw && window.location.hash.indexOf('#tree=') === 0) raw = decodeURIComponent(window.location.hash.slice(6));
    } catch (_) {}
    if (!raw) return null;
    const ids = raw.split(/[.,|_-]/).filter(Boolean);
    if (ids.length !== QUESTIONS.length) return null;
    const answers = ids.map((id, i) => QUESTIONS[i].answers.find(answer => answer.id === id));
    return answers.every(Boolean) ? answers : null;
  }

  function writeTreeUrl() {
    if (!state.answers.length) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tree', answerSignature(state.answers));
      window.history.replaceState(null, '', url.href);
    } catch (_) {}
  }

  function clearTreeUrl() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('tree');
      if (url.hash.indexOf('#tree=') === 0) url.hash = '';
      window.history.replaceState(null, '', url.href);
    } catch (_) {}
  }

  function beginReveal(runId) {
    if (runId !== state.runId) return;
    state.mode = 'revealing';
    state.locked = true;
    state.fly = null;
    clearOptionsDom();
    els.questionCard.classList.remove('is-entering');
    els.questionCard.classList.add('is-leaving');
    els.journey.classList.add('is-revealing');
    document.body.dataset.mode = 'revealing';
    els.journey.setAttribute('aria-hidden', 'true');
    announce('五个答案正在汇聚，属于你的圣诞树即将出现。');

    let profile;
    try {
      profile = Tree.createProfile(state.answers);
    } catch (error) {
      console.error('Tree generation failed', error);
      showToast('造树时遇到了一点风雪，请再试一次', 4000);
      window.setTimeout(() => { if (runId === state.runId) restartJourney(); }, 900);
      return;
    }
    state.profile = profile;
    state.artworkPromise = null;
    if (Music && state.answers[4]) Music.setReveal(state.answers[4].id);
    const t = timing();
    const using3D = !!(state.use3D && ThreeTree && ThreeTree.supported);
    scene.externalTree = using3D;
    scene.startReveal(profile, { duration: t.reveal });
    if (using3D) {
      ThreeTree.show(profile, {
        grow: true, delay: t.threeDelay, duration: t.threeGrow,
        layoutFn: () => scene.getTreeRect()
      }).catch(error => {
        console.warn('WebGL tree failed, using procedural 2D fallback', error);
        if (runId !== state.runId) return;
        state.use3D = false; scene.externalTree = false; ThreeTree.hide();
      });
      schedule(() => {
        scene.reveal = null;
        scene.mode = 'final';
        finishReveal(runId);
      }, t.threeDelay + t.threeGrow + (reduced() ? 260 : 420), runId);
    } else {
      schedule(() => {
        scene.reveal = null;
        scene.mode = 'final';
        finishReveal(runId);
      }, t.reveal, runId);
    }
  }

  function finishReveal(runId, opts) {
    opts = opts || {};
    if (runId !== state.runId || !state.profile) return;
    state.mode = 'finale';
    document.body.dataset.mode = 'finale';
    if (state.use3D && ThreeTree && ThreeTree.visible) {
      ThreeTree.finishGrowth();
      ThreeTree.setInteractive(true);
    }
    if (Music && state.answers[4] && !opts.restored) Music.setFinale(state.answers[4].id);
    populateFinale(state.profile);
    els.journey.classList.add('is-hidden');
    els.journey.setAttribute('aria-hidden', 'true');
    els.journey.classList.remove('is-revealing');
    els.resultCard.classList.remove('is-settled');
    els.finale.classList.remove('is-hidden');
    els.finale.classList.add('is-visible');
    els.finale.setAttribute('aria-hidden', 'false');
    writeTreeUrl();
    window.setTimeout(() => { if (runId === state.runId) els.resultCard.classList.add('is-settled'); }, opts.restored ? 30 : (reduced() ? 30 : 980));
    announce(`你的圣诞树「${state.profile.title}」已经长成。编号 ${state.profile.serial}。`);
  }

  function populateFinale(profile) {
    const vibe = state.answers[4];
    els.finale.style.setProperty('--card-accent', vibe.accent);
    els.finale.style.setProperty('--card-accent-2', vibe.glow);
    els.resultCard.style.setProperty('--card-accent', vibe.accent);
    els.resultCard.style.setProperty('--card-accent-2', vibe.glow);
    els.treeSerial.textContent = profile.serial;
    els.treeVibe.textContent = vibe.label;
    els.treeTitle.textContent = `「${profile.title}」`;
    els.treeBlessing.textContent = profile.blessing;
    els.choiceTrail.innerHTML = state.answers.map(ans => `<span class="choice-chip" style="--chip-color:${ans.accent}" title="${ans.label}" aria-label="${ans.label}">${Icons.get(ans.icon)}</span>`).join('');
    els.downloadBtn.disabled = false;
    els.downloadBtn.querySelector('span').textContent = '保存分享图';
    els.shareBtn.hidden = false;
    els.shareBtn.querySelector('span').textContent = typeof navigator.share === 'function' ? '分享给朋友' : '分享作品';
    const motionAvailable = !!(state.use3D && Motion && Motion.supported());
    els.motionBtn.hidden = !motionAvailable;
    els.motionBtn.disabled = !motionAvailable;
    els.motionBtn.querySelector('span').textContent = '保存动态贺卡';
    const hint = els.resultCard.querySelector('.wish-hint');
    if (hint) hint.innerHTML = state.use3D
      ? '<span aria-hidden="true"></span>拖动旋转 · 双指缩放 · 点按挂件看答案 · 轻触树身许愿'
      : '<span aria-hidden="true"></span>轻触树身，许一个愿望';
  }

  async function restoreFinalFromAnswers(answers) {
    const runId = state.runId;
    state.mode = 'restoring'; state.locked = true; state.answers = answers.slice();
    let profile;
    try { profile = Tree.createProfile(state.answers); }
    catch (error) { console.warn('Unable to restore tree', error); return false; }
    state.profile = profile; state.artworkPromise = null;

    els.prelude.classList.add('is-hidden'); els.prelude.setAttribute('aria-hidden', 'true');
    els.journey.classList.add('is-hidden'); els.journey.setAttribute('aria-hidden', 'true');
    els.finale.classList.add('is-hidden'); els.finale.classList.remove('is-visible'); els.finale.setAttribute('aria-hidden', 'true');
    document.body.dataset.mode = 'revealing';
    createProgress(); updateProgress(QUESTIONS.length - 1, true, answers[4].accent);
    scene.reset(); scene.externalTree = state.use3D; scene.mode = 'final'; scene.stage = 5; scene.progress = 5; scene.targetProgress = 5; scene.tree = profile;
    if (Music) Music.restoreFinale(answers[4].id);
    if (state.use3D && ThreeTree && ThreeTree.supported) {
      try {
        await ThreeTree.show(profile, { grow: false, duration: 900, layoutFn: () => scene.getTreeRect() });
        if (runId !== state.runId) return false;
        ThreeTree.finishGrowth();
        ThreeTree.setInteractive(true);
      } catch (error) {
        console.warn('WebGL restore failed, using procedural 2D fallback', error);
        state.use3D = false; scene.externalTree = false; ThreeTree.clear();
      }
    }
    if (runId !== state.runId) return false;
    finishReveal(runId, { restored: true });
    return true;
  }

  function enterJourney(autoStart) {
    if (state.mode !== 'prelude') return;
    state.mode = 'starting';
    els.startBtn.disabled = true;
    clearTreeUrl();
    if (ThreeTree) ThreeTree.clear();
    state.use3D = !!(ThreeTree && ThreeTree.supported);
    scene.externalTree = state.use3D;
    if (Music) Music.enterJourney(0);
    els.prelude.classList.add('is-leaving');
    els.prelude.setAttribute('aria-hidden', 'true');
    scene.mode = 'journey'; scene.setStage(0);
    const t = timing(), runId = state.runId;
    schedule(() => {
      els.prelude.classList.add('is-hidden');
      els.journey.classList.remove('is-hidden');
      els.journey.setAttribute('aria-hidden', 'false');
      els.journey.classList.add('is-entering');
      document.body.dataset.mode = 'journey';
      state.mode = 'journey'; state.stage = 0; state.answers = []; state.locked = true;
      prepareQuestion(0, false);
      schedule(() => {
        els.journey.classList.remove('is-entering');
        spawnOptions(0);
      }, t.journeyLead, runId);
    }, t.preludeOut, runId);
  }

  function restartJourney() {
    state.runId++;
    clearTimers();
    state.mode = 'journey'; state.stage = 0; state.answers = []; state.locked = true; state.fly = null;
    state.profile = null; state.artworkPromise = null; state.exportBusy = false;
    clearTreeUrl();
    if (ThreeTree) ThreeTree.clear();
    state.use3D = !!(ThreeTree && ThreeTree.supported);
    scene.externalTree = state.use3D;
    if (Music) Music.restart();
    clearOptionsDom();
    scene.reset(); scene.mode = 'journey'; scene.setStage(0);
    els.finale.classList.add('is-hidden');
    els.finale.classList.remove('is-visible');
    els.finale.setAttribute('aria-hidden', 'true');
    els.resultCard.classList.remove('is-settled');
    els.journey.classList.remove('is-hidden', 'is-revealing');
    els.journey.setAttribute('aria-hidden', 'false');
    document.body.dataset.mode = 'journey';
    prepareQuestion(0, false);
    els.journey.classList.remove('is-entering');
    void els.journey.offsetWidth;
    els.journey.classList.add('is-entering');
    const t = timing(), runId = state.runId;
    schedule(() => {
      els.journey.classList.remove('is-entering');
      spawnOptions(0);
    }, t.restartLead, runId);
    announce('新的雪夜已经展开，请接住第一题的答案。');
  }

  function safeFileName(profile) {
    return `雪落成树_${profile.title.replace(/[\\/:*?"<>|「」]/g, '')}_${profile.serial}.png`;
  }

  function motionFileName(profile, extension) {
    return `雪落成树_${profile.title.replace(/[\\/:*?"<>|「」]/g, '')}_${profile.serial}_动态贺卡.${extension}`;
  }

  function getArtwork() {
    if (!state.profile) return Promise.reject(new Error('No tree profile'));
    if (!state.artworkPromise) {
      const profile = state.profile;
      const primary = (state.use3D && ThreeTree && ThreeTree.visible)
        ? ThreeTree.exportArtwork(profile).catch(error => {
            console.warn('3D export failed, falling back to procedural 2D artwork', error);
            return Tree.exportArtwork(profile);
          })
        : Tree.exportArtwork(profile);
      state.artworkPromise = primary.then(result => ({ ...result, filename: safeFileName(profile) }));
    }
    return state.artworkPromise;
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (_) { return false; }
  }

  function triggerBlobDownload(blob, dataUrl, filename) {
    const link = document.createElement('a');
    link.download = filename;
    let objectUrl = '';
    if (blob) { objectUrl = URL.createObjectURL(blob); link.href = objectUrl; }
    else link.href = dataUrl;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => { link.remove(); if (objectUrl) URL.revokeObjectURL(objectUrl); }, 6000);
  }

  async function downloadArtwork() {
    if (state.exportBusy || !state.profile) return;
    state.exportBusy = true;
    const label = els.downloadBtn.querySelector('span');
    els.downloadBtn.disabled = true; label.textContent = '正在装进画框…';
    try {
      const art = await getArtwork();
      triggerBlobDownload(art.blob, art.dataUrl, art.filename);
      showToast('分享图已保存，去送给朋友吧');
      announce('分享图已保存。');
    } catch (error) {
      console.error('Export failed', error);
      state.artworkPromise = null;
      showToast('保存没有成功，请再试一次', 3400);
    } finally {
      state.exportBusy = false; els.downloadBtn.disabled = false; label.textContent = '保存分享图';
    }
  }

  async function downloadMotionCard() {
    if (state.exportBusy || !state.profile || !Motion) return;
    if (!Motion.supported() || !state.use3D) {
      showToast('当前浏览器暂不支持动态贺卡，可以保存静态分享图', 3200);
      return;
    }
    state.exportBusy = true;
    const label = els.motionBtn.querySelector('span');
    const all = [els.downloadBtn, els.motionBtn, els.shareBtn, els.restartBtn];
    all.forEach(btn => { btn.disabled = true; });
    label.textContent = '正在渲染…';
    try {
      const result = await Motion.record(state.profile);
      triggerBlobDownload(result.blob, null, motionFileName(state.profile, result.extension));
      const sizeMb = (result.size / 1048576).toFixed(1);
      showToast(`高清动态贺卡已保存 · ${result.width}×${result.height} · ${sizeMb} MB`, 3600);
      announce(`高清动态贺卡已保存，${result.width} 乘 ${result.height} 像素。`);
    } catch (error) {
      if (error && error.name === 'AbortError') showToast('已取消动态贺卡', 1800);
      else { console.warn('Motion card export failed', error); showToast(error && error.code === 'UNSUPPORTED' ? '当前浏览器暂不支持动态贺卡' : '动态贺卡生成失败，请重试或保存静态分享图', 3400); }
    } finally {
      state.exportBusy = false;
      all.forEach(btn => { btn.disabled = false; });
      els.motionBtn.hidden = !(state.use3D && Motion && Motion.supported());
      label.textContent = '保存动态贺卡';
    }
  }

  async function shareArtwork() {
    if (state.exportBusy || !state.profile) return;
    state.exportBusy = true;
    const span = els.shareBtn.querySelector('span');
    const oldLabel = span.textContent;
    els.shareBtn.disabled = true; span.textContent = '正在准备…';
    let art = null;
    try {
      art = await getArtwork();
      const file = art.blob && window.File ? new File([art.blob], art.filename, { type: 'image/png' }) : null;
      const shareableUrl = /^https?:$/i.test(window.location.protocol) ? window.location.href : '';
      const payload = { title: `雪落成树 ·「${state.profile.title}」`, text: `${state.profile.blessing}${shareableUrl ? `\n${shareableUrl}` : ''}` };
      if (file) payload.files = [file];
      const canShareFiles = !file || !navigator.canShare || navigator.canShare({ files: [file] });
      if (typeof navigator.share === 'function' && canShareFiles) {
        await navigator.share(payload);
        showToast('分享面板已打开');
      } else {
        const copied = shareableUrl ? await copyText(shareableUrl) : false;
        triggerBlobDownload(art.blob, art.dataUrl, art.filename);
        showToast(copied ? '图片已保存，作品链接已复制' : '图片已保存，可以发给朋友啦', 3400);
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      console.warn('Share failed, falling back to download', error);
      if (art) {
        triggerBlobDownload(art.blob, art.dataUrl, art.filename);
        showToast('已为你保存图片，可以发给朋友啦', 3200);
      } else showToast('分享没有成功，请再试一次', 3200);
    } finally {
      state.exportBusy = false; els.shareBtn.disabled = false; span.textContent = oldLabel || '分享给朋友';
    }
  }

  function onResize() {
    if (!state.particles.length || state.mode !== 'journey' || state.locked) return;
    const w = els.optionsLayer.clientWidth, h = els.optionsLayer.clientHeight;
    if (!state.arena.w || Math.abs(w - state.arena.w) > 18 || Math.abs(h - state.arena.h) > 115) initArenaParticles(true);
  }

  // Events
  els.startBtn.addEventListener('click', () => enterJourney(false));
  els.downloadBtn.addEventListener('click', downloadArtwork);
  els.motionBtn.addEventListener('click', downloadMotionCard);
  els.shareBtn.addEventListener('click', shareArtwork);
  els.restartBtn.addEventListener('click', restartJourney);
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    state.pointer.x = e.clientX; state.pointer.y = e.clientY; state.pointer.active = true;
  }, { passive: true });
  window.addEventListener('pointerleave', () => { state.pointer.active = false; });
  window.addEventListener('blur', () => { state.pointer.active = false; });
  window.addEventListener('pointerdown', e => {
    if (state.mode !== 'finale' || !state.profile) return;
    if (e.target.closest && e.target.closest('.result-card')) return;
    state.wishTap = { id: e.pointerId, x: e.clientX, y: e.clientY, runId: state.runId };
  }, { passive: true });
  window.addEventListener('pointerup', e => {
    const tap = state.wishTap; state.wishTap = null;
    if (!tap || tap.id !== e.pointerId || tap.runId !== state.runId || state.mode !== 'finale' || !state.profile) return;
    if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) return;
    scene.triggerWish(tap.x, tap.y, state.profile.answers[0].accent, state.profile.answers[0].glow);
    if (state.use3D && ThreeTree && typeof ThreeTree.triggerWish === 'function') ThreeTree.triggerWish();
    if (Music) Music.sfxWish();
  }, { passive: true });
  window.addEventListener('pointercancel', () => { state.wishTap = null; }, { passive: true });
  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(onResize, 160); });
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', e => { scene.reduced = !!e.matches; });
  document.addEventListener('keydown', e => {
    if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && Music && Music.supported) {
      const enabled = Music.toggle();
      showToast(enabled ? '背景音乐已开启' : '背景音乐已关闭', 1700);
      return;
    }
    const motionOverlay = $('motion-export');
    if (e.key === 'Escape' && motionOverlay && !motionOverlay.hidden) {
      const cancel = $('motion-cancel'); if (cancel) cancel.click();
      return;
    }
    if (e.key === 'Escape' && state.mode === 'finale') restartJourney();
  });

  setupMusic();
  createProgress();
  prepareQuestion(0, false);
  const restoredAnswers = readRestoreAnswers();
  if (restoredAnswers) {
    restoreFinalFromAnswers(restoredAnswers).then(ok => {
      if (ok) return;
      clearTreeUrl();
      els.prelude.classList.remove('is-hidden', 'is-leaving'); els.prelude.setAttribute('aria-hidden', 'false');
      els.journey.classList.add('is-hidden'); els.finale.classList.add('is-hidden');
      state.mode = 'prelude'; state.answers = []; state.profile = null; scene.setPrelude();
      enterJourney(true);
    });
  } else {
    if (!reduced()) {
      window.requestAnimationFrame(() => els.prelude.classList.add('is-intro'));
      // The timer restores the base-visible state even if a browser pauses compositor animations.
      window.setTimeout(() => els.prelude.classList.remove('is-intro'), 2500);
    }
    // A short cinematic opening still leads into the first question automatically.
    schedule(() => { if (state.mode === 'prelude') enterJourney(true); }, reduced() ? 90 : 2800, state.runId);
  }
  requestAnimationFrame(tickArena);
})();
