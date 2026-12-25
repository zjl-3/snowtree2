(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const TW = 900;
  const TH = 1000;
  const BASE_Y = 930;
  const CENTER_X = 450;

  const VIBES = {
    galaxy: {
      dark: ['#06172b', '#092640', '#0b3954'],
      mid: ['#0d5c6a', '#14767c', '#22978e'],
      light: ['#48c9ba', '#73dfcf', '#a9f7e6'],
      trunk: '#101a30', trunkLight: '#405b7d', snow: '#defaff',
      accents: ['#6ec8ff', '#a493ff', '#ffd0ef', '#dffaff', '#ffd166'],
      garland: ['#7be2ff', '#a997ff', '#e8fcff'],
      aura: ['#183b92', '#5639ad', '#0b6f85'],
      height: 1.03, width: 1.01, density: 1.00, asym: 0.035, sweep: 0.025, droop: 0.90, band: 0.025, wraps: 2
    },
    festive: {
      dark: ['#05271c', '#083a25', '#0d5031'],
      mid: ['#12613a', '#1a7a45', '#299455'],
      light: ['#42b963', '#77d77d', '#c7ef8e'],
      trunk: '#3b241c', trunkLight: '#8b5b3f', snow: '#fff5df',
      accents: ['#ff5d68', '#ffd166', '#fff1c7', '#48d597', '#ff9161'],
      garland: ['#ff5964', '#ffd166', '#fff1c7'],
      aura: ['#7d241d', '#b66a1e', '#145b3b'],
      height: 0.98, width: 1.05, density: 1.16, asym: 0.025, sweep: 0.00, droop: 0.93, band: 0.025, wraps: 2
    },
    quirky: {
      dark: ['#17123b', '#22264b', '#173e52'],
      mid: ['#315b52', '#2d7661', '#438d61'],
      light: ['#66c86e', '#9ee65e', '#d4ff7f'],
      trunk: '#2d1c44', trunkLight: '#7b4f9d', snow: '#f1eaff',
      accents: ['#9cff6b', '#ff70cc', '#6ee7ff', '#ffe071', '#b58cff'],
      garland: ['#9cff6b', '#ff70cc', '#6ee7ff'],
      aura: ['#4b248e', '#a62f8a', '#1f806b'],
      height: 1.00, width: 1.04, density: 1.03, asym: 0.115, sweep: 0.055, droop: 0.86, band: 0.045, wraps: 1
    },
    dreamy: {
      dark: ['#0a263f', '#10394f', '#15515c'],
      mid: ['#1a6e73', '#268b89', '#3ca59d'],
      light: ['#67d4bb', '#96e9d1', '#d0fff0'],
      trunk: '#2d2c4b', trunkLight: '#796c9b', snow: '#fff1fc',
      accents: ['#ff9ee5', '#8ee8ff', '#fff1be', '#d1b5ff', '#ffb5a7'],
      garland: ['#ffc4ef', '#b9ecff', '#fff4d7'],
      aura: ['#6f3ab6', '#b74591', '#1f808e'],
      height: 1.02, width: 1.06, density: 1.11, asym: 0.045, sweep: 0.045, droop: 1.03, band: 0.035, wraps: 2
    },
    wonder: {
      dark: ['#042b31', '#074148', '#0a5a59'],
      mid: ['#0d766c', '#16917c', '#2aad8d'],
      light: ['#3dd0a6', '#7de7bd', '#d0ffd0'],
      trunk: '#2a252c', trunkLight: '#7a6552', snow: '#e9fff6',
      accents: ['#5ef2cf', '#ffe17a', '#86b7ff', '#ff9bc5', '#e9fff8'],
      garland: ['#5ef2cf', '#ffe17a', '#9aedff'],
      aura: ['#0c6d68', '#4e9e5d', '#2452a5'],
      height: 1.04, width: 1.02, density: 1.04, asym: 0.075, sweep: 0.14, droop: 0.82, band: 0.035, wraps: 2
    }
  };

  const DAY_MODS = {
    game: { height: 1.00, width: 1.00, exponent: 0.64, tiers: 7, density: 1.08, asym: 0.065, sweep: 0.00, droop: 0.88, band: 0.060, angular: true },
    book: { height: 1.08, width: 0.86, exponent: 0.84, tiers: 6, density: 0.97, asym: 0.015, sweep: 0.00, droop: 0.90, band: 0.028, angular: false },
    cycle: { height: 0.97, width: 1.08, exponent: 0.67, tiers: 6, density: 1.01, asym: 0.12, sweep: 0.13, droop: 0.86, band: 0.032, angular: false },
    ball: { height: 0.98, width: 1.04, exponent: 0.59, tiers: 8, density: 1.06, asym: 0.025, sweep: 0.00, droop: 0.94, band: 0.030, angular: false },
    rest: { height: 1.03, width: 0.93, exponent: 0.73, tiers: 5, density: 0.83, asym: 0.050, sweep: 0.025, droop: 1.05, band: 0.095, angular: false }
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#ffffff').replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgba(hex, a) {
    const c = hexToRgb(hex);
    return `rgba(${c.r},${c.g},${c.b},${a})`;
  }

  function mix(hexA, hexB, t) {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    const c = {
      r: Math.round(lerp(a.r, b.r, t)),
      g: Math.round(lerp(a.g, b.g, t)),
      b: Math.round(lerp(a.b, b.b, t))
    };
    return `rgb(${c.r},${c.g},${c.b})`;
  }

  function rr(ctx, x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function cubicPoint(p, t) {
    const m = 1 - t;
    const a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
    return { x: a * p[0].x + b * p[1].x + c * p[2].x + d * p[3].x, y: a * p[0].y + b * p[1].y + c * p[2].y + d * p[3].y };
  }

  function cubicTangent(p, t) {
    const m = 1 - t;
    return {
      x: 3 * m * m * (p[1].x - p[0].x) + 6 * m * t * (p[2].x - p[1].x) + 3 * t * t * (p[3].x - p[2].x),
      y: 3 * m * m * (p[1].y - p[0].y) + 6 * m * t * (p[2].y - p[1].y) + 3 * t * t * (p[3].y - p[2].y)
    };
  }

  function pathCubic(ctx, p) {
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    ctx.bezierCurveTo(p[1].x, p[1].y, p[2].x, p[2].y, p[3].x, p[3].y);
  }

  function titleAndBlessing(answers, seed, profile) {
    const [wish, day, companion, gift, vibe] = answers;
    const titleTemplates = [
      `${vibe.place}里的${companion.noun}树`,
      `${wish.poetic}与${companion.noun}的${vibe.place}树`,
      `${vibe.adj}${vibe.place}树`,
      `${companion.noun}的${wish.poetic}${vibe.place}树`
    ];
    const title = titleTemplates[seed % titleTemplates.length];
    const vibeLines = {
      galaxy: '愿你每一次抬头，都能在辽阔夜色里认出自己的星。',
      festive: '愿你的日子常有笑声作伴，推门就是暖灯与相聚。',
      quirky: '愿你的奇思妙想总有人接住，平凡日常也能蹦出彩带。',
      dreamy: '愿你做过的梦慢慢发光，柔软的心意都被温柔收藏。',
      wonder: '愿你带着好奇心走向远方，转弯处总有新的风景。'
    };
    const wishLines = {
      courage: '带着一点勇气，', joy: '揣好满怀快乐，', freedom: '顺着心里的风，', luck: '迎着不期而遇的好运，', wealth: '让丰盛与从容一起，'
    };
    const giftLines = {
      savings: '把每一步都存成底气。', travel: '把下一程走成闪亮的故事。', chance: '推开那扇写着“可能”的门。', health: '让活力像灯串一样常亮。', bond: '和珍惜的人并肩把日子过暖。'
    };
    const companionLines = {
      cat: '再让会说话的猫替你保管一个秘密。',
      penguin: '也记得和不睡觉的企鹅分享一小块夜色。',
      fish: '让会飞的鱼带你越过一小片云。',
      robot: '允许迷糊机器人偶尔按错一个快乐的按钮。',
      bear: '累了就靠在大熊身边，把今天轻轻放下。'
    };
    const blessing = `${vibeLines[vibe.id]}新的一岁，${wishLines[wish.id]}${giftLines[gift.id]}${companionLines[companion.id]}`;
    const serial = String(((seed >>> 0) % 0x10000)).padStart(4, '0').toUpperCase();
    return { title, blessing, serial };
  }

  function createProfile(answers, salt) {
    const signature = answers.map(a => a.id).join('|');
    // The answer signature is the complete identity of the tree: refreshing or reopening the same
    // five choices reproduces every branch, ornament, color and title exactly.
    const seed = hashString('snow-into-tree-final-v2|' + signature + (salt == null ? '' : '|' + salt));
    const nonce = seed;
    const rng = mulberry32(seed);
    const wish = answers[0], day = answers[1], companion = answers[2], gift = answers[3], vibeAnswer = answers[4];
    const v = VIBES[vibeAnswer.id];
    const d = DAY_MODS[day.id];

    const profile = {
      seed, nonce, answers,
      signature, seedHex: seed.toString(16).padStart(8, '0'),
      wishId: wish.id, dayId: day.id, companionId: companion.id, giftId: gift.id, vibeId: vibeAnswer.id,
      palette: v,
      title: '', blessing: '', serial: '',
      height: clamp((0.96 + rng() * 0.08) * v.height * d.height, 0.86, 1.16),
      width: clamp((0.96 + rng() * 0.08) * v.width * d.width, 0.78, 1.20),
      exponent: clamp(d.exponent + (rng() - 0.5) * 0.05, 0.54, 0.92),
      tiers: d.tiers + (rng() > 0.56 ? 1 : 0),
      density: clamp(v.density * d.density * (0.94 + rng() * 0.12), 0.72, 1.38),
      asym: clamp(v.asym + d.asym + (rng() - 0.5) * 0.055, -0.12, 0.24),
      sweep: clamp(v.sweep + d.sweep + (rng() - 0.5) * 0.045, -0.10, 0.24),
      droop: clamp(v.droop + (d.droop - 0.90) * 0.55 + (rng() - 0.5) * 0.10, 0.70, 1.18),
      band: d.band + (rng() - 0.5) * 0.016,
      angular: !!d.angular,
      lean: (rng() - 0.5) * 0.08 + (day.id === 'cycle' || vibeAnswer.id === 'wonder' ? 0.045 : 0),
      noisePhase: rng() * TAU,
      phase: rng() * TAU,
      wraps: v.wraps,
      ornaments: [], specials: [], lights: [], floaters: [], branches: [],
      activityIsHero: day.id === 'rest' ? 3 : 4,
      companionCount: day.id === 'rest' ? 5 : 6,
      giftCount: gift.id === 'bond' || gift.id === 'health' ? 5 : 4
    };

    const names = titleAndBlessing(answers, seed, profile);
    profile.title = names.title;
    profile.blessing = names.blessing;
    profile.serial = names.serial;
    profile.tagline = `${vibeAnswer.label} · ${companion.label} · ${wish.label}`;
    profile.treeHeight = 760 * profile.height;
    profile.maxHalf = 252 * profile.width;
    profile.topY = BASE_Y - profile.treeHeight;

    profile.yAt = function (t) { return BASE_Y - profile.treeHeight * t; };
    profile.cxAt = function (t) {
      return CENTER_X + Math.sin(clamp(t, 0, 1) * Math.PI) * profile.sweep * 58 + profile.lean * (t - 0.22) * 48;
    };
    profile.halfWidth = function (t, side) {
      t = clamp(t, 0, 1);
      if (t >= 0.999) return 0;
      const taper = Math.pow(1 - t, profile.exponent);
      const belly = 0.78 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.06 + 0.02));
      const bands = 1 + profile.band * Math.cos(t * profile.tiers * TAU + profile.noisePhase);
      const edgeNoise = 1 + 0.030 * Math.sin(t * 19 + profile.noisePhase) + 0.020 * Math.sin(t * 37 + profile.phase);
      const wave = profile.asym * (0.58 + 0.42 * Math.sin(t * 5.3 + profile.phase));
      const asym = side > 0 ? 1 + wave : 1 - wave;
      return Math.max(0, profile.maxHalf * taper * belly * 1.12 * bands * edgeNoise * asym);
    };

    buildBranches(profile, rng);
    const layer = document.createElement('canvas');
    layer.width = TW;
    layer.height = TH;
    const ctx = layer.getContext('2d');
    paintTreeLayer(ctx, profile);
    profile.layer = layer;
    return profile;
  }

  function buildBranches(profile, rng) {
    const branchRng = mulberry32((profile.seed ^ 0x9e3779b9) >>> 0);
    const layerDefs = [
      { layer: 0, count: Math.round(28 * profile.density), depthLo: 0.81, depthHi: 0.94 },
      { layer: 1, count: Math.round(39 * profile.density), depthLo: 0.91, depthHi: 1.02 },
      { layer: 2, count: Math.round(31 * profile.density), depthLo: 0.69, depthHi: 0.91 }
    ];
    const branches = [];
    let index = 0;
    layerDefs.forEach((def, li) => {
      for (let i = 0; i < def.count; i++) {
        const local = (i + 0.12 + branchRng() * 0.74) / def.count;
        const t = 0.025 + local * 0.865;
        let side = (i + li) % 2 === 0 ? 1 : -1;
        if (branchRng() < 0.14) side *= -1;
        const depth = lerp(def.depthLo, def.depthHi, branchRng());
        const span = Math.max(22, profile.halfWidth(t, side) * depth);
        const rootX = profile.cxAt(t);
        const rootY = profile.yAt(t) + (branchRng() - 0.5) * 11;
        const lift = (16 + branchRng() * 23 + 20 * t) * (1 - t * 0.25);
        const endY = rootY + (12 + span * 0.105) * profile.droop + (branchRng() - 0.5) * 13;
        const angular = profile.angular;
        const p = [
          { x: rootX, y: rootY },
          { x: rootX + side * span * (angular ? 0.39 : 0.27), y: rootY - lift },
          { x: rootX + side * span * (angular ? 0.71 : 0.68), y: rootY - lift * (angular ? 0.16 : 0.43) },
          { x: rootX + side * span, y: endY }
        ];
        branches.push({
          index, layer: def.layer, t, side, depth, span, p, phase: branchRng() * TAU,
          branchSeed: (branchRng() * 0xffffffff) >>> 0
        });
        index++;
      }
    });
    profile.branches = branches;
  }

  function paletteForBranch(profile, layer, r) {
    const p = profile.palette;
    if (layer === 0) {
      if (r < 0.45) return p.dark[0];
      if (r < 0.82) return p.dark[1];
      return p.dark[2];
    }
    if (layer === 1) {
      if (r < 0.16) return p.dark[1];
      if (r < 0.52) return p.mid[0];
      if (r < 0.86) return p.mid[1];
      return p.mid[2];
    }
    if (r < 0.12) return p.mid[1];
    if (r < 0.40) return p.mid[2];
    if (r < 0.72) return p.light[0];
    if (r < 0.91) return p.light[1];
    return p.light[2];
  }

  function drawBranch(ctx, profile, b) {
    const rand = mulberry32((profile.seed ^ Math.imul(b.index + 17, 2654435761) ^ b.branchSeed) >>> 0);
    const p = b.p;
    const pal = profile.palette;
    const baseWidth = (b.layer === 0 ? 8.5 : b.layer === 1 ? 9.5 : 8.0) + b.depth * 7;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Deep branch spine.
    ctx.globalAlpha = b.layer === 0 ? 0.78 : 0.96;
    pathCubic(ctx, p);
    ctx.strokeStyle = b.layer === 2 ? pal.dark[1] : pal.dark[0];
    ctx.lineWidth = baseWidth;
    ctx.stroke();

    pathCubic(ctx, p);
    ctx.strokeStyle = b.layer === 0 ? pal.dark[2] : b.layer === 1 ? pal.mid[0] : pal.mid[1];
    ctx.lineWidth = Math.max(3, baseWidth * 0.46);
    ctx.stroke();

    pathCubic(ctx, p);
    ctx.strokeStyle = b.layer === 2 ? pal.light[0] : pal.mid[1];
    ctx.globalAlpha = b.layer === 0 ? 0.38 : 0.52;
    ctx.lineWidth = Math.max(1.2, baseWidth * 0.13);
    ctx.stroke();

    ctx.globalAlpha = 1;
    const steps = clamp(Math.round(8 + b.span / 9.5), 9, 27);
    const needleCount = b.layer === 0 ? 4 : 5;
    for (let s = 0; s <= steps; s++) {
      const u = 0.055 + (s / steps) * 0.945;
      const pt = cubicPoint(p, u);
      const tan = cubicTangent(p, u);
      const angle = Math.atan2(tan.y, tan.x);
      const lengthBase = (8.5 + 18 * (1 - u * 0.42)) * (0.73 + rand() * 0.50) * (0.82 + b.depth * 0.22);

      const normalX = -Math.sin(angle), normalY = Math.cos(angle);
      const tangentLen = Math.hypot(tan.x, tan.y) || 1;
      const tanX = tan.x / tangentLen, tanY = tan.y / tangentLen;

      for (let k = 0; k < needleCount; k++) {
        const sgn = k % 2 === 0 ? 1 : -1;
        const offset = (rand() - 0.5) * 3.4;
        const sx = pt.x + normalX * offset - tanX * (rand() * 4);
        const sy = pt.y + normalY * offset - tanY * (rand() * 4);
        const spread = sgn * (0.30 + rand() * 0.72) + (rand() - 0.5) * 0.16;
        const len = lengthBase * (0.60 + rand() * 0.58);
        const ex = sx + Math.cos(angle + spread) * len;
        const ey = sy + Math.sin(angle + spread) * len;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = paletteForBranch(profile, b.layer, rand());
        ctx.globalAlpha = b.layer === 0 ? 0.58 + rand() * 0.25 : 0.78 + rand() * 0.20;
        ctx.lineWidth = 1.0 + rand() * (b.layer === 0 ? 1.0 : 1.45);
        ctx.stroke();
      }

      // A forward-facing tuft gives each spray a fuller, three-dimensional core.
      if (s % 2 === 0) {
        const len = lengthBase * (0.45 + rand() * 0.35);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + tanX * len + normalX * (rand() - 0.5) * 8, pt.y + tanY * len + normalY * (rand() - 0.5) * 8);
        ctx.strokeStyle = paletteForBranch(profile, b.layer, rand());
        ctx.globalAlpha = 0.66 + rand() * 0.22;
        ctx.lineWidth = 1.15 + rand() * 1.1;
        ctx.stroke();
      }

      if (b.layer > 0 && s > 1 && rand() < 0.12) {
        ctx.beginPath();
        ctx.arc(pt.x + normalX * -4, pt.y + normalY * -4, 1 + rand() * 1.2, 0, TAU);
        ctx.fillStyle = rgba(pal.snow, 0.34 + rand() * 0.24);
        ctx.fill();
      }
    }

    // A few frosty strokes sit along the top of selected boughs.
    if (b.layer > 0 && rand() < 0.44) {
      const u0 = 0.28 + rand() * 0.28;
      const u1 = Math.min(0.94, u0 + 0.20 + rand() * 0.24);
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) {
        const u = lerp(u0, u1, j / 8);
        const pt = cubicPoint(p, u);
        const tan = cubicTangent(p, u);
        const tl = Math.hypot(tan.x, tan.y) || 1;
        const nx = -tan.y / tl, ny = tan.x / tl;
        const x = pt.x + nx * 5, y = pt.y + ny * 5;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(pal.snow, 0.20 + rand() * 0.14);
      ctx.lineWidth = 1.6 + rand() * 1.2;
      ctx.stroke();
    }

    // Bright little tips catch the winter light.
    if (b.layer > 0 && rand() < 0.42) {
      const tip = p[3];
      const g = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 11);
      g.addColorStop(0, rgba(pal.light[2], 0.60));
      g.addColorStop(1, rgba(pal.light[2], 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 11, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function paintTreeLayer(ctx, profile) {
    ctx.clearRect(0, 0, TW, TH);
    const pal = profile.palette;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Soft interior volume behind the needles.
    const aura = ctx.createRadialGradient(450, 520, 30, 450, 520, 390);
    aura.addColorStop(0, rgba(pal.mid[1], 0.16));
    aura.addColorStop(0.52, rgba(pal.mid[0], 0.08));
    aura.addColorStop(1, rgba(pal.mid[0], 0));
    ctx.fillStyle = aura;
    ctx.fillRect(50, 40, 800, 930);

    const byLayer = [[], [], []];
    profile.branches.forEach(b => byLayer[b.layer].push(b));
    byLayer[0].sort((a, b) => a.t - b.t);
    byLayer[0].forEach(b => drawBranch(ctx, profile, b));
    byLayer[1].sort((a, b) => a.t - b.t);
    byLayer[1].forEach(b => drawBranch(ctx, profile, b));

    drawTrunk(ctx, profile);

    byLayer[2].sort((a, b) => a.t - b.t);
    byLayer[2].forEach(b => drawBranch(ctx, profile, b));

    prepareDecorations(profile);
    drawGarlands(ctx, profile);
    profile.ornaments.forEach(o => {
      if (o.group === 'bauble' || o.group === 'star') drawBauble(ctx, profile, o);
      else drawMedallion(ctx, profile, o);
    });
    drawTopper(ctx, profile);
    ctx.restore();
  }

  function drawTrunk(ctx, profile) {
    const pal = profile.palette;
    const bottomY = BASE_Y + 5;
    const topY = profile.yAt(0.29);
    const topX = profile.cxAt(0.25);
    const baseX = profile.cxAt(0.02);
    const wTop = 12, wBase = 23;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(topX - wTop, topY);
    ctx.bezierCurveTo(topX - wTop - 4, lerp(topY, bottomY, 0.45), baseX - wBase + 2, bottomY - 82, baseX - wBase - 4, bottomY - 12);
    ctx.quadraticCurveTo(baseX - wBase - 18, bottomY - 1, baseX - 43, bottomY + 4);
    ctx.quadraticCurveTo(baseX - 5, bottomY - 4, baseX + 7, bottomY + 5);
    ctx.quadraticCurveTo(baseX + 22, bottomY - 2, baseX + 44, bottomY + 4);
    ctx.quadraticCurveTo(baseX + wBase + 12, bottomY - 3, baseX + wBase + 3, bottomY - 14);
    ctx.bezierCurveTo(baseX + wBase + 1, bottomY - 78, topX + wTop + 5, lerp(topY, bottomY, 0.42), topX + wTop, topY);
    ctx.closePath();
    const tg = ctx.createLinearGradient(baseX - 30, 0, baseX + 30, 0);
    tg.addColorStop(0, mix(pal.trunk, '#000000', 0.28));
    tg.addColorStop(0.35, pal.trunk);
    tg.addColorStop(0.68, mix(pal.trunk, pal.trunkLight, 0.42));
    tg.addColorStop(1, mix(pal.trunk, '#000000', 0.22));
    ctx.fillStyle = tg;
    ctx.shadowColor = 'rgba(0,0,0,.42)';
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba(pal.trunkLight, 0.58);
    ctx.lineWidth = 2.3;
    ctx.stroke();

    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = pal.trunkLight;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const x = baseX - 16 + i * 7;
      ctx.beginPath();
      ctx.moveTo(x, bottomY - 16 - i * 4);
      ctx.bezierCurveTo(x - 4, bottomY - 75, x + 8, bottomY - 115 - i * 9, x - 3, bottomY - 156 - i * 12);
      ctx.stroke();
    }
    ctx.restore();

    // Snow and magic gather around the roots.
    const ground = ctx.createRadialGradient(baseX, bottomY + 2, 2, baseX, bottomY + 2, 102);
    ground.addColorStop(0, rgba(pal.light[1], 0.32));
    ground.addColorStop(0.46, rgba(pal.snow, 0.12));
    ground.addColorStop(1, rgba(pal.snow, 0));
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.ellipse(baseX, bottomY + 2, 105, 23, 0, 0, TAU);
    ctx.fill();
  }

  function chooseAttach(profile, rng, used, opts) {
    const candidates = profile.branches.filter(b => b.layer > 0 && b.t >= opts.tMin && b.t <= opts.tMax);
    let fallback = null;
    for (let attempt = 0; attempt < 130; attempt++) {
      const b = candidates[Math.floor(rng() * candidates.length)];
      if (!b) break;
      const u = lerp(opts.uMin, opts.uMax, rng());
      const pt = cubicPoint(b.p, u);
      const pos = { x: pt.x + (rng() - 0.5) * 8, y: pt.y + 5 + (rng() - 0.5) * 7, t: b.t, branch: b, u };
      if (!fallback) fallback = pos;
      let okay = true;
      for (let i = 0; i < used.length; i++) {
        const dx = pos.x - used[i].x, dy = pos.y - used[i].y;
        const minD = Math.max(opts.minDist, (opts.radius || 18) + (used[i].radius || 18) + 8);
        if (dx * dx + dy * dy < minD * minD) { okay = false; break; }
      }
      if (okay) return pos;
    }
    return fallback || { x: 450, y: 520, t: 0.45, branch: candidates[0], u: 0.6 };
  }

  function prepareDecorations(profile) {
    if (profile._decorReady) return;
    profile._decorReady = true;
    const rng = mulberry32((profile.seed ^ 0x51f15e5d) >>> 0);
    const used = [];
    const specials = [];

    function addSpecial(group, id, radius, minDist, fromOuter) {
      const pos = chooseAttach(profile, rng, used, {
        tMin: 0.10, tMax: 0.82, uMin: fromOuter ? 0.46 : 0.27, uMax: 0.96,
        minDist, radius
      });
      const spec = { group, id, x: pos.x, y: pos.y, radius, t: pos.t, seed: rng(), accent: '', glow: '' };
      used.push(spec);
      specials.push(spec);
      return spec;
    }

    const order = [];
    for (let i = 0; i < profile.activityIsHero; i++) order.push(['activity', profile.dayId, 22 + rng() * 4]);
    for (let i = 0; i < profile.companionCount; i++) order.push(['companion', profile.companionId, 24 + rng() * 5]);
    for (let i = 0; i < profile.giftCount; i++) order.push(['gift', profile.giftId, 21 + rng() * 4]);
    // Interleave the families so each choice is legible throughout the whole silhouette.
    order.sort((a, b) => {
      const rank = g => g[0] === 'companion' ? 0 : g[0] === 'activity' ? 1 : 2;
      return rank(a) - rank(b);
    });
    const mixed = [];
    const buckets = [order.filter(o => o[0] === 'companion'), order.filter(o => o[0] === 'activity'), order.filter(o => o[0] === 'gift')];
    let cursor = 0;
    while (mixed.length < order.length) {
      for (let b = 0; b < buckets.length; b++) {
        const idx = (b + cursor) % buckets.length;
        if (buckets[idx].length) mixed.push(buckets[idx].shift());
      }
      cursor++;
    }
    mixed.forEach(([group, id, radius]) => addSpecial(group, id, radius, group === 'companion' ? 49 : 43, true));

    const starCount = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < starCount; i++) {
      const spec = addSpecial('star', profile.wishId, 17 + rng() * 5, 39, false);
      spec.accent = profile.palette.accents[(i + 1) % profile.palette.accents.length];
    }

    const accentPool = [profile.answers[0].accent, ...profile.palette.accents, ...profile.palette.garland];
    const targetCount = Math.round(clamp(44 + rng() * 9 + (profile.density - 0.95) * 22, 42, 68));
    let guard = 0;
    while (used.length < targetCount && guard < targetCount * 3) {
      guard++;
      const radius = 10.5 + rng() * 8.5;
      const pos = chooseAttach(profile, rng, used, { tMin: 0.075, tMax: 0.86, uMin: 0.25, uMax: 0.965, minDist: 17, radius });
      const styleRoll = rng();
      const kind = styleRoll < 0.10 ? 'drop' : styleRoll < 0.23 ? 'facet' : styleRoll < 0.35 ? 'ring' : 'round';
      const accent = accentPool[Math.floor(rng() * accentPool.length)];
      const spec = { group: 'bauble', kind, x: pos.x, y: pos.y, radius, t: pos.t, accent, seed: rng(), glint: rng() };
      used.push(spec);
      specials.push(spec);
    }

    // Paint baubles first so the story medallions remain crisp and readable.
    specials.sort((a, b) => {
      const rank = o => o.group === 'bauble' || o.group === 'star' ? 0 : 1;
      return rank(a) - rank(b) || a.y - b.y;
    });
    profile.ornaments = specials;

    // Floating geometry for the quirky style and drifting dust for everything else.
    for (let i = 0; i < 9; i++) {
      profile.floaters.push({
        x: 110 + rng() * 680, y: 180 + rng() * 620, size: 5 + rng() * 8,
        phase: rng() * TAU, speed: 0.35 + rng() * 0.45,
        kind: ['ring', 'tri', 'plus', 'diamond'][i % 4], color: profile.palette.accents[i % profile.palette.accents.length]
      });
    }
  }

  function drawGarlands(ctx, profile) {
    const pal = profile.palette;
    const lights = [];
    const wrapCount = profile.wraps;
    for (let wrap = 0; wrap < wrapCount; wrap++) {
      const turns = wrapCount === 1 ? 4.7 : 3.85 + wrap * 0.38;
      const phase = profile.phase + wrap * 2.25 + 0.35;
      const dir = wrap % 2 === 0 ? 1 : -1;
      const pts = [];
      const n = 150;
      for (let i = 0; i <= n; i++) {
        const t = lerp(0.045, 0.895, i / n);
        const a = t * turns * TAU + phase;
        const s = Math.sin(a);
        const side = s >= 0 ? 1 : -1;
        const width = profile.halfWidth(t, side) * 0.84;
        pts.push({
          x: profile.cxAt(t) + dir * s * width,
          y: profile.yAt(t) + Math.cos(a) * Math.min(15, 5 + width * 0.055) + 7,
          t, wave: s
        });
      }
      drawGarlandPath(ctx, profile, pts, wrap);
      for (let i = 4; i < pts.length - 3; i += wrapCount === 1 ? 6 : 7) {
        const pt = pts[i];
        lights.push({
          x: pt.x, y: pt.y,
          color: pal.accents[(i + wrap * 2) % pal.accents.length],
          phase: i * 0.71 + wrap * 1.8,
          size: profile.vibeId === 'festive' ? 5.2 : profile.vibeId === 'dreamy' ? 4.4 : 3.8,
          kind: profile.vibeId === 'galaxy' && i % 3 === 0 ? 'star' : 'orb'
        });
      }
    }
    profile.lights = lights;
  }

  function tracePoints(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    if (close) ctx.closePath();
  }

  function drawGarlandPath(ctx, profile, pts, wrapIndex) {
    const pal = profile.palette;
    const x0 = pts[0].x, y0 = pts[0].y, x1 = pts[pts.length - 1].x, y1 = pts[pts.length - 1].y;
    let grad = ctx.createLinearGradient(x0, y0, x1, y1);
    pal.garland.forEach((c, i) => grad.addColorStop(i / (pal.garland.length - 1), c));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (profile.vibeId === 'festive') {
      tracePoints(ctx, pts);
      ctx.strokeStyle = 'rgba(45,5,16,.45)'; ctx.lineWidth = 14; ctx.stroke();
      tracePoints(ctx, pts);
      ctx.strokeStyle = pal.garland[wrapIndex % 2 === 0 ? 0 : 1]; ctx.lineWidth = 9; ctx.stroke();
      tracePoints(ctx, pts);
      ctx.strokeStyle = 'rgba(255,248,221,.72)'; ctx.lineWidth = 2.2; ctx.stroke();
    } else if (profile.vibeId === 'galaxy') {
      tracePoints(ctx, pts);
      ctx.strokeStyle = rgba(pal.garland[0], 0.18); ctx.lineWidth = 9; ctx.stroke();
      tracePoints(ctx, pts);
      ctx.strokeStyle = grad; ctx.lineWidth = 2.7; ctx.setLineDash([2, 10]); ctx.stroke();
      ctx.setLineDash([]);
    } else if (profile.vibeId === 'quirky') {
      tracePoints(ctx, pts);
      ctx.strokeStyle = rgba(pal.garland[wrapIndex % 3], 0.22); ctx.lineWidth = 17; ctx.stroke();
      for (let pass = 0; pass < 3; pass++) {
        tracePoints(ctx, pts);
        ctx.strokeStyle = rgba(pal.garland[pass], 0.95); ctx.lineWidth = 5.2;
        ctx.setLineDash([46, 170]); ctx.lineDashOffset = -pass * 56 + wrapIndex * 20; ctx.stroke();
      }
      ctx.setLineDash([]);
    } else if (profile.vibeId === 'dreamy') {
      tracePoints(ctx, pts);
      ctx.strokeStyle = 'rgba(255,255,255,.24)'; ctx.lineWidth = 4; ctx.stroke();
      for (let i = 5; i < pts.length - 4; i += 5) {
        const c = pal.accents[(i / 5 + wrapIndex) % pal.accents.length | 0];
        const r = 4.3 + Math.sin(i * 0.4) * 1.2;
        const g = ctx.createRadialGradient(pts[i].x - 1.5, pts[i].y - 1.8, 0.5, pts[i].x, pts[i].y, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, c); g.addColorStop(1, rgba(c, 0.58));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, r, 0, TAU); ctx.fill();
      }
    } else {
      // Flowing aurora ribbons, with a wide transparent envelope and a bright core.
      tracePoints(ctx, pts);
      ctx.strokeStyle = rgba(pal.garland[wrapIndex % 3], 0.17); ctx.lineWidth = 22; ctx.stroke();
      tracePoints(ctx, pts);
      ctx.strokeStyle = grad; ctx.globalAlpha = 0.88; ctx.lineWidth = 6; ctx.stroke();
      ctx.globalAlpha = 0.72; ctx.strokeStyle = 'rgba(255,255,255,.72)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
  }

  function drawBauble(ctx, profile, o) {
    const pal = profile.palette;
    const r = o.radius, x = o.x, y = o.y;
    ctx.save();
    if (o.group === 'star') {
      ctx.shadowColor = o.accent; ctx.shadowBlur = 16;
      drawSparkStar(ctx, x, y, r * 1.15, r * 0.48, 4, o.accent);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.beginPath(); ctx.arc(x - r * 0.15, y - r * 0.18, r * 0.18, 0, TAU); ctx.fill();
      ctx.restore();
      return;
    }

    // Thread, cap, shadow.
    ctx.strokeStyle = 'rgba(10,16,30,.55)'; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(x, y - r - 13); ctx.lineTo(x, y - r - 3); ctx.stroke();
    ctx.shadowColor = 'rgba(0,0,0,.42)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    const accent = o.accent;
    let fill;
    if (o.kind === 'facet') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + i * TAU / 6;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 1.08;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      fill = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      fill.addColorStop(0, mix(accent, '#ffffff', 0.55)); fill.addColorStop(0.48, accent); fill.addColorStop(1, mix(accent, '#11152c', 0.55));
    } else if (o.kind === 'drop') {
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.25);
      ctx.bezierCurveTo(x + r * 0.25, y - r * 0.65, x + r, y - r * 0.10, x + r, y + r * 0.28);
      ctx.bezierCurveTo(x + r, y + r * 0.90, x + r * 0.55, y + r * 1.16, x, y + r * 1.16);
      ctx.bezierCurveTo(x - r * 0.55, y + r * 1.16, x - r, y + r * 0.90, x - r, y + r * 0.28);
      ctx.bezierCurveTo(x - r, y - r * 0.10, x - r * 0.25, y - r * 0.65, x, y - r * 1.25);
      ctx.closePath();
      fill = ctx.createRadialGradient(x - r * 0.34, y - r * 0.3, 1, x, y, r * 1.45);
      fill.addColorStop(0, mix(accent, '#ffffff', 0.72)); fill.addColorStop(0.28, accent); fill.addColorStop(1, mix(accent, '#0c1428', 0.60));
    } else if (o.kind === 'ring') {
      fill = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r * 1.15);
      fill.addColorStop(0, mix(accent, '#ffffff', 0.55)); fill.addColorStop(0.5, accent); fill.addColorStop(1, mix(accent, '#10152d', 0.45));
      ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, r * 1.08, r, 0, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = rgba(pal.dark[0], 0.68); ctx.beginPath(); ctx.ellipse(x, y, r * 0.48, r * 0.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
      drawBaubleCap(ctx, x, y - r, accent, r);
      return;
    } else {
      fill = ctx.createRadialGradient(x - r * 0.36, y - r * 0.40, r * 0.05, x - r * 0.05, y, r * 1.25);
      fill.addColorStop(0, mix(accent, '#ffffff', 0.78)); fill.addColorStop(0.24, accent); fill.addColorStop(0.74, mix(accent, '#0c1428', 0.22)); fill.addColorStop(1, mix(accent, '#07101f', 0.68));
      ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = fill; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = rgba(pal.light[2], 0.42); ctx.lineWidth = 1.15; ctx.stroke();

    // Glass highlight and a tiny secondary reflection.
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.34, y - r * 0.38, r * 0.18, r * 0.31, -0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.30)';
    ctx.beginPath(); ctx.arc(x + r * 0.36, y - r * 0.28, r * 0.10, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(accent, 0.42); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r + 2.4, 0.28, 1.24); ctx.stroke();
    ctx.restore();
    drawBaubleCap(ctx, x, y - r, accent, r);
  }

  function drawBaubleCap(ctx, x, y, accent, r) {
    ctx.save();
    ctx.fillStyle = '#f2d59b'; rr(ctx, x - r * 0.24, y - 4.6, r * 0.48, 7.5, 2.2); ctx.fill();
    ctx.strokeStyle = 'rgba(57,36,17,.7)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 7.5, 3.2, Math.PI, TAU); ctx.strokeStyle = '#e4be75'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.restore();
  }

  function drawSparkStar(ctx, x, y, outer, inner, points, color) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / points;
      const r = i % 2 === 0 ? outer : inner;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(x - outer * 0.18, y - outer * 0.24, 1, x, y, outer * 1.1);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.38, mix(color, '#ffffff', 0.35)); g.addColorStop(1, color);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.58)'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.restore();
  }

  function drawMedallion(ctx, profile, o) {
    const pal = profile.palette;
    const r = o.radius, x = o.x, y = o.y;
    let accent, glow;
    if (o.group === 'companion') {
      const hit = profile.answers[2]; accent = hit.accent; glow = hit.glow;
    } else if (o.group === 'gift') {
      const hit = profile.answers[3]; accent = hit.accent; glow = hit.glow;
    } else {
      const hit = profile.answers[1]; accent = hit.accent; glow = hit.glow;
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(10,16,30,.60)'; ctx.lineWidth = 1.35;
    ctx.beginPath(); ctx.moveTo(x, y - r - 16); ctx.lineTo(x, y - r - 3); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - r - 15, 2.7, 0, TAU); ctx.fillStyle = '#f4d89d'; ctx.fill();

    // Glassy medallion body.
    ctx.shadowColor = 'rgba(0,0,0,.52)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
    const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.38, r * 0.08, x, y, r * 1.14);
    g.addColorStop(0, mix(accent, '#ffffff', 0.44));
    g.addColorStop(0.36, mix(accent, pal.dark[0], 0.35));
    g.addColorStop(1, mix(pal.dark[0], glow, 0.20));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = accent; ctx.lineWidth = 3.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x, y, r - 3.4, Math.PI * 1.03, Math.PI * 1.70); ctx.stroke();

    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r - 3.6, 0, TAU); ctx.clip();
    ctx.translate(x, y);
    if (o.group === 'companion') drawCompanionGlyph(ctx, o.id, r, profile);
    else if (o.group === 'gift') drawGiftGlyph(ctx, o.id, r, accent, glow);
    else drawActivityGlyph(ctx, o.id, r, accent, glow);
    ctx.restore();

    // Warm glass reflection.
    ctx.fillStyle = 'rgba(255,255,255,.20)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.42, r * 0.32, r * 0.12, -0.55, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function glyphStroke(ctx, color, w) { ctx.strokeStyle = color || '#fff5e9'; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
  function glyphFill(ctx, color) { ctx.fillStyle = color; ctx.fill(); }

  function drawActivityGlyph(ctx, id, r, accent, glow) {
    const s = r / 26;
    ctx.scale(s, s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id === 'game') {
      rr(ctx, -17, -8, 34, 17, 8); glyphFill(ctx, '#241b4b'); glyphStroke(ctx, '#fff6ff', 2.1);
      ctx.beginPath(); ctx.moveTo(-9, -1); ctx.lineTo(-3, -1); ctx.moveTo(-6, -4); ctx.lineTo(-6, 2); glyphStroke(ctx, accent, 2.6);
      ctx.fillStyle = '#ff8ecb'; ctx.beginPath(); ctx.arc(7, -2, 2.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6ee7ff'; ctx.beginPath(); ctx.arc(11.5, 2, 2.2, 0, TAU); ctx.fill();
    } else if (id === 'book') {
      ctx.fillStyle = '#fff3df'; ctx.beginPath(); ctx.moveTo(-16, -10); ctx.quadraticCurveTo(-7, -13, 0, -8); ctx.lineTo(0, 11); ctx.quadraticCurveTo(-8, 7, -16, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe4cb'; ctx.beginPath(); ctx.moveTo(16, -10); ctx.quadraticCurveTo(7, -13, 0, -8); ctx.lineTo(0, 11); ctx.quadraticCurveTo(8, 7, 16, 10); ctx.closePath(); ctx.fill();
      glyphStroke(ctx, accent, 1.8);
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 11); glyphStroke(ctx, '#8c4562', 1.5);
      ctx.beginPath(); ctx.moveTo(-12, -5); ctx.lineTo(-4, -4); ctx.moveTo(-12, 0); ctx.lineTo(-4, 1); ctx.moveTo(4, -4); ctx.lineTo(12, -5); ctx.moveTo(4, 1); ctx.lineTo(12, 0); glyphStroke(ctx, '#c68677', 1.3);
    } else if (id === 'cycle') {
      ctx.beginPath(); ctx.arc(-11, 7, 6.4, 0, TAU); ctx.strokeStyle = '#f7fbff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(11, 7, 6.4, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-11, 7); ctx.lineTo(-4, -5); ctx.lineTo(3, -5); ctx.lineTo(11, 7); ctx.moveTo(-11, 7); ctx.lineTo(3, -5); ctx.lineTo(-2, 7); ctx.lineTo(-11, 7); glyphStroke(ctx, accent, 2.2);
      ctx.beginPath(); ctx.moveTo(2, -5); ctx.lineTo(4, -10); ctx.lineTo(9, -10); glyphStroke(ctx, '#fff', 2);
    } else if (id === 'ball') {
      ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, TAU); ctx.fillStyle = accent; ctx.fill(); glyphStroke(ctx, '#fff5df', 2);
      ctx.beginPath(); ctx.moveTo(-14, -1); ctx.quadraticCurveTo(-2, 1, 8, 12); ctx.moveTo(-6, -13); ctx.quadraticCurveTo(3, 0, 14, 4); ctx.moveTo(6, -13); ctx.quadraticCurveTo(3, 2, 6, 13); glyphStroke(ctx, '#742e35', 1.6);
    } else {
      ctx.beginPath(); ctx.arc(4, -1, 11, 0, TAU); ctx.fillStyle = '#fff0b8'; ctx.fill();
      ctx.beginPath(); ctx.arc(9, -4, 10, 0, TAU); ctx.fillStyle = '#2a3972'; ctx.fill();
      ctx.fillStyle = '#d7e6ff'; ctx.beginPath(); ctx.arc(-11, 7, 5.5, 0, TAU); ctx.arc(-2, 4, 7, 0, TAU); ctx.arc(7, 8, 5, 0, TAU); ctx.fill();
      rr(ctx, -14, 7, 25, 8, 4); ctx.fill();
    }
  }

  function drawCompanionGlyph(ctx, id, r, profile) {
    const s = r / 27;
    ctx.scale(s, s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id === 'cat') {
      glyphFill(ctx, '#ffe2ee'); ctx.beginPath(); ctx.moveTo(-15, -1); ctx.lineTo(-12, -16); ctx.lineTo(-3, -8); ctx.lineTo(3, -8); ctx.lineTo(12, -16); ctx.lineTo(15, -1); ctx.quadraticCurveTo(21, 11, 9, 17); ctx.quadraticCurveTo(0, 21, -9, 17); ctx.quadraticCurveTo(-21, 11, -15, -1); ctx.fill();
      glyphStroke(ctx, '#642450', 1.8);
      ctx.fillStyle = '#642450'; ctx.beginPath(); ctx.ellipse(-6, 1, 2, 2.8, 0, 0, TAU); ctx.ellipse(6, 1, 2, 2.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff8fb0'; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-2.4, 6.5); ctx.lineTo(2.4, 6.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, 5); ctx.lineTo(-22, 3); ctx.moveTo(-14, 9); ctx.lineTo(-21, 12); ctx.moveTo(14, 5); ctx.lineTo(22, 3); ctx.moveTo(14, 9); ctx.lineTo(21, 12); glyphStroke(ctx, '#642450', 1.4);
    } else if (id === 'penguin') {
      glyphFill(ctx, '#132b4b'); ctx.beginPath(); ctx.ellipse(0, 1, 14, 18, 0, 0, TAU); ctx.fill(); glyphStroke(ctx, '#c9f4ff', 1.6);
      glyphFill(ctx, '#f8fbff'); ctx.beginPath(); ctx.ellipse(0, 7, 8.5, 11.5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-5, -6, 4.3, 0, TAU); ctx.arc(5, -6, 4.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffbf55'; ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(4, -1); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#17304e'; ctx.beginPath(); ctx.arc(-5, -6.5, 1.45, 0, TAU); ctx.arc(5, -6.5, 1.45, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, 2); ctx.quadraticCurveTo(-23, 5, -16, 12); ctx.moveTo(14, 2); ctx.quadraticCurveTo(23, 5, 16, 12); glyphStroke(ctx, '#132b4b', 3.2);
    } else if (id === 'fish') {
      glyphFill(ctx, '#65e6cf'); ctx.beginPath(); ctx.moveTo(-16, 2); ctx.quadraticCurveTo(-5, -12, 11, -5); ctx.lineTo(22, -12); ctx.lineTo(19, 0); ctx.lineTo(22, 11); ctx.lineTo(10, 5); ctx.quadraticCurveTo(-6, 13, -16, 2); ctx.fill(); glyphStroke(ctx, '#eafff9', 1.8);
      ctx.fillStyle = '#0a4053'; ctx.beginPath(); ctx.arc(-7, -1, 2.1, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-2, -4); ctx.quadraticCurveTo(4, -19, 13, -14); ctx.quadraticCurveTo(7, -9, 7, -4); glyphStroke(ctx, '#d7fff8', 2.4);
      ctx.strokeStyle = 'rgba(235,255,255,.8)'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(-20, -10, 2.5, 0, TAU); ctx.arc(-17, -17, 1.5, 0, TAU); ctx.strokeStyle = 'rgba(235,255,255,.8)'; ctx.stroke();
    } else if (id === 'robot') {
      rr(ctx, -14, -10, 28, 25, 7); glyphFill(ctx, '#dfe9ff'); glyphStroke(ctx, '#483278', 2);
      ctx.fillStyle = '#362164'; ctx.beginPath(); ctx.arc(-6, 0, 3.1, 0, TAU); ctx.arc(6, 0, 3.1, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-7, -1, 1, 0, TAU); ctx.arc(5, -1, 1, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6, 9); ctx.lineTo(6, 9); glyphStroke(ctx, '#7b58c4', 2.2);
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -19); glyphStroke(ctx, '#483278', 2); ctx.fillStyle = '#ffca68'; ctx.beginPath(); ctx.arc(0, -21, 3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-19, -2); ctx.lineTo(-19, 6); ctx.moveTo(19, -2); ctx.lineTo(19, 6); glyphStroke(ctx, '#7b58c4', 3.5);
    } else {
      ctx.fillStyle = '#a96543'; ctx.beginPath(); ctx.arc(-11, -10, 6.4, 0, TAU); ctx.arc(11, -10, 6.4, 0, TAU); ctx.fill(); glyphStroke(ctx, '#ffe3bc', 1.6);
      glyphFill(ctx, '#cf8457'); ctx.beginPath(); ctx.ellipse(0, 2, 16.5, 16, 0, 0, TAU); ctx.fill(); glyphStroke(ctx, '#ffe3bc', 1.8);
      glyphFill(ctx, '#f6d6a7'); ctx.beginPath(); ctx.ellipse(0, 7, 7.3, 5.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3e201b'; ctx.beginPath(); ctx.arc(-6, -1, 1.8, 0, TAU); ctx.arc(6, -1, 1.8, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 4.7, 2.8, 2.1, 0, 0, TAU); ctx.fill();
    }
  }

  function drawGiftGlyph(ctx, id, r, accent, glow) {
    const s = r / 25;
    ctx.scale(s, s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id === 'savings') {
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, 8 - i * 6, 12, 4.5, 0, 0, TAU); ctx.fillStyle = i === 2 ? '#ffe68b' : mix(accent, '#5e3515', 0.20 + i * 0.1); ctx.fill(); ctx.strokeStyle = '#fff1ba'; ctx.lineWidth = 1.4; ctx.stroke(); }
      ctx.fillStyle = '#fff1a8'; ctx.font = '700 12px Georgia'; ctx.textAlign = 'center'; ctx.fillText('+', 0, -3);
    } else if (id === 'travel') {
      rr(ctx, -15, -9, 30, 24, 5); glyphFill(ctx, '#48a9df'); glyphStroke(ctx, '#e9fbff', 2);
      ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-8, -15); ctx.quadraticCurveTo(-8, -18, -5, -18); ctx.lineTo(5, -18); ctx.quadraticCurveTo(8, -18, 8, -15); ctx.lineTo(8, -9); glyphStroke(ctx, '#e9fbff', 2.2);
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(-9, 14); ctx.moveTo(9, -8); ctx.lineTo(9, 14); ctx.moveTo(-14, 2); ctx.lineTo(14, 2); glyphStroke(ctx, '#e9fbff', 1.6);
      ctx.fillStyle = '#ffe06c'; ctx.beginPath(); ctx.arc(3, 8, 3, 0, TAU); ctx.fill();
    } else if (id === 'chance') {
      ctx.beginPath(); ctx.arc(-7, -5, 8, 0, TAU); glyphFill(ctx, 'rgba(255,255,255,.14)'); glyphStroke(ctx, '#fff0ff', 2.5);
      ctx.beginPath(); ctx.moveTo(-1, 1); ctx.lineTo(16, 16); ctx.moveTo(10, 10); ctx.lineTo(15, 5); ctx.moveTo(6, 6); ctx.lineTo(10, 2); glyphStroke(ctx, '#ffe88e', 2.8);
      drawSparkStar(ctx, -7, -5, 5.2, 2.1, 4, '#ffe88e');
    } else if (id === 'health') {
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(-21, 1, -17, -13, -9, -13); ctx.bezierCurveTo(-3, -13, 0, -8, 0, -6); ctx.bezierCurveTo(0, -8, 3, -13, 9, -13); ctx.bezierCurveTo(17, -13, 21, 1, 0, 14); ctx.closePath(); glyphFill(ctx, '#ff7187'); glyphStroke(ctx, '#fff0df', 2);
      ctx.beginPath(); ctx.moveTo(-12, 1); ctx.lineTo(-5, 1); ctx.lineTo(-2, -5); ctx.lineTo(2, 6); ctx.lineTo(5, 1); ctx.lineTo(12, 1); glyphStroke(ctx, '#fffaf0', 2.2);
    } else {
      ctx.beginPath(); ctx.moveTo(-5, 11); ctx.bezierCurveTo(-19, 2, -17, -11, -10, -11); ctx.bezierCurveTo(-4, -11, -5, -3, -5, -3); ctx.bezierCurveTo(-5, -3, -4, -11, 2, -11); ctx.bezierCurveTo(9, -11, 11, 2, -5, 11); ctx.closePath(); glyphFill(ctx, '#ff9dce'); glyphStroke(ctx, '#fff1f9', 1.8);
      ctx.beginPath(); ctx.moveTo(5, 16); ctx.bezierCurveTo(-9, 7, -7, -6, 0, -6); ctx.bezierCurveTo(6, -6, 5, 2, 5, 2); ctx.bezierCurveTo(5, 2, 6, -6, 12, -6); ctx.bezierCurveTo(19, -6, 21, 7, 5, 16); ctx.closePath(); glyphFill(ctx, '#b7a4ff'); glyphStroke(ctx, '#fff1f9', 1.8);
    }
  }

  function drawTopper(ctx, profile) {
    const pal = profile.palette;
    const x = profile.cxAt(1), y = profile.yAt(1) - 10;
    const wish = profile.answers[0];
    const accent = wish.accent, glow = wish.glow;
    ctx.save();
    const halo = ctx.createRadialGradient(x, y - 2, 2, x, y - 2, 92);
    halo.addColorStop(0, rgba(glow, 0.50)); halo.addColorStop(0.36, rgba(accent, 0.22)); halo.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y - 2, 92, 0, TAU); ctx.fill();

    ctx.translate(x, y - 2);
    ctx.shadowColor = accent; ctx.shadowBlur = 20;
    if (profile.wishId === 'courage') {
      drawFacetStar(ctx, 0, 0, 54, 20, 8, '#fff4e9', accent, glow);
      ctx.shadowBlur = 8; ctx.fillStyle = '#fff8d8'; ctx.beginPath(); ctx.moveTo(4, -27); ctx.lineTo(-10, 2); ctx.lineTo(-1, 2); ctx.lineTo(-5, 29); ctx.lineTo(13, -6); ctx.lineTo(4, -6); ctx.closePath(); ctx.fill();
    } else if (profile.wishId === 'joy') {
      ctx.save(); ctx.rotate(0);
      for (let i = 0; i < 16; i++) {
        ctx.save(); ctx.rotate(i * TAU / 16);
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(i % 2 ? 4.5 : 6.5, -43 - (i % 2) * 7); ctx.lineTo(0, -34); ctx.lineTo(i % 2 ? -4.5 : -6.5, -43 - (i % 2) * 7); ctx.closePath();
        ctx.fillStyle = i % 2 ? '#ffd166' : '#ff9f59'; ctx.fill(); ctx.restore();
      }
      ctx.restore();
      const g = ctx.createRadialGradient(-7, -8, 2, 0, 0, 25); g.addColorStop(0, '#fffef1'); g.addColorStop(0.38, '#ffe789'); g.addColorStop(1, '#ff9d55');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 23, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff1ba'; ctx.lineWidth = 2.4; ctx.stroke();
      drawSparkStar(ctx, 0, 0, 15, 5.2, 4, '#fffdf2');
    } else if (profile.wishId === 'freedom') {
      // An origami wing-star swept toward the wind.
      ctx.fillStyle = '#7ae9f3'; ctx.beginPath(); ctx.moveTo(-4, 24); ctx.lineTo(52, -28); ctx.lineTo(19, 0); ctx.lineTo(11, 28); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c9fbff'; ctx.beginPath(); ctx.moveTo(-8, 22); ctx.lineTo(48, -25); ctx.lineTo(5, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4e9be8'; ctx.beginPath(); ctx.moveTo(-8, 22); ctx.lineTo(-49, -10); ctx.lineTo(-13, 5); ctx.lineTo(-5, 29); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.82)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-49, -10); ctx.lineTo(1, 3); ctx.lineTo(48, -25); ctx.moveTo(1, 3); ctx.lineTo(-8, 22); ctx.stroke();
      drawSparkStar(ctx, 0, 5, 17, 6, 4, '#fff5c8');
    } else if (profile.wishId === 'luck') {
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate(i * Math.PI / 2 + Math.PI / 4 + Math.sin(i * 1.7) * 0.08);
        const g = ctx.createLinearGradient(0, -7, 0, -42); g.addColorStop(0, '#24ae6a'); g.addColorStop(1, '#b7f460');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -5); ctx.bezierCurveTo(-25, -14, -20, -38, -4, -38); ctx.bezierCurveTo(8, -38, 12, -20, 0, -5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(235,255,200,.8)'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.restore();
      }
      drawSparkStar(ctx, 0, 0, 25, 9, 4, '#fff0a0');
      ctx.strokeStyle = '#e4b75b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(1, 16); ctx.quadraticCurveTo(10, 30, 2, 42); ctx.stroke();
    } else {
      // Faceted diamond sun for abundance.
      drawFacetStar(ctx, 0, 0, 49, 27, 6, '#fff6c7', '#ffd05a', '#ff7a54');
      ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.beginPath(); ctx.moveTo(-3, -36); ctx.lineTo(17, -9); ctx.lineTo(-3, -3); ctx.lineTo(-23, -9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(113,49,25,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-23, -9); ctx.lineTo(23, -9); ctx.moveTo(-3, -36); ctx.lineTo(-3, 40); ctx.moveTo(17, -9); ctx.lineTo(-3, 40); ctx.moveTo(-23, -9); ctx.lineTo(-3, 40); ctx.stroke();
      drawSparkStar(ctx, 0, -2, 17, 6, 4, '#fffef2');
    }
    ctx.restore();
  }

  function drawFacetStar(ctx, x, y, outer, inner, points, light, mid, dark) {
    ctx.save(); ctx.translate(x, y);
    for (let i = 0; i < points; i++) {
      const a = -Math.PI / 2 + i * TAU / points;
      const a2 = a + TAU / points;
      const ox = Math.cos(a) * outer, oy = Math.sin(a) * outer;
      const ox2 = Math.cos(a2) * outer, oy2 = Math.sin(a2) * outer;
      const ix = Math.cos((a + a2) / 2) * inner, iy = Math.sin((a + a2) / 2) * inner;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ox, oy); ctx.lineTo(ix, iy); ctx.closePath(); ctx.fillStyle = i % 2 ? mid : light; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ix, iy); ctx.lineTo(ox2, oy2); ctx.closePath(); ctx.fillStyle = i % 2 ? dark : mid; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  function performanceSafeTime() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
  }

  function drawDynamic(ctx, profile, time, alpha) {
    const pal = profile.palette;
    const a0 = alpha == null ? 1 : alpha;
    ctx.save();
    ctx.globalAlpha = a0;

    if (profile.vibeId === 'galaxy') {
      ctx.save();
      ctx.strokeStyle = rgba(pal.garland[0], 0.19); ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.translate(450, 505 - i * 28); ctx.rotate(-0.26 + i * 0.11);
        ctx.setLineDash([4, 13]); ctx.lineDashOffset = -time * (8 + i * 2);
        ctx.beginPath(); ctx.ellipse(0, 0, 310 - i * 44, 74 - i * 10, 0, 0, TAU); ctx.stroke(); ctx.restore();
      }
      ctx.restore();
    } else if (profile.vibeId === 'wonder') {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const ph = time * (0.22 + i * 0.04) + i * 2.1;
        const cx = 450 + Math.cos(ph) * (170 + i * 22), cy = 520 + Math.sin(ph * 1.4) * 175 + i * 30 - 70;
        const tx = -Math.sin(ph) * 66, ty = Math.cos(ph * 1.4) * 52;
        const g = ctx.createLinearGradient(cx, cy, cx - tx, cy - ty);
        g.addColorStop(0, rgba(pal.garland[i], 0.82)); g.addColorStop(1, rgba(pal.garland[i], 0));
        ctx.strokeStyle = g; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx - tx * 0.45 + 15, cy - ty * 0.5, cx - tx, cy - ty); ctx.stroke();
        ctx.fillStyle = '#fff9d6'; ctx.beginPath(); ctx.arc(cx, cy, 4.2, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    if (profile.vibeId === 'quirky') {
      profile.floaters.forEach((f, i) => {
        const x = f.x + Math.sin(time * f.speed + f.phase) * 15;
        const y = f.y + Math.cos(time * f.speed * 0.8 + f.phase) * 20;
        ctx.save(); ctx.translate(x, y); ctx.rotate(time * f.speed * 0.35 + f.phase);
        ctx.strokeStyle = f.color; ctx.fillStyle = rgba(f.color, 0.25); ctx.lineWidth = 2.2; ctx.globalAlpha = a0 * (0.58 + 0.25 * Math.sin(time + i));
        if (f.kind === 'ring') { ctx.beginPath(); ctx.arc(0, 0, f.size, 0, TAU); ctx.fill(); ctx.stroke(); }
        else if (f.kind === 'tri') { ctx.beginPath(); ctx.moveTo(0, -f.size); ctx.lineTo(f.size * 0.92, f.size * 0.72); ctx.lineTo(-f.size * 0.92, f.size * 0.72); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        else if (f.kind === 'plus') { ctx.beginPath(); ctx.moveTo(-f.size, 0); ctx.lineTo(f.size, 0); ctx.moveTo(0, -f.size); ctx.lineTo(0, f.size); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(0, -f.size); ctx.lineTo(f.size, 0); ctx.lineTo(0, f.size); ctx.lineTo(-f.size, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        ctx.restore();
      });
    }

    // Twinkling string lights use additive blending for a soft, photographic bloom.
    ctx.globalCompositeOperation = 'lighter';
    profile.lights.forEach((l, i) => {
      let pulse = 0.55 + 0.45 * Math.pow((Math.sin(time * (1.35 + (i % 5) * 0.12) + l.phase) + 1) / 2, 2.2);
      if (profile.vibeId === 'festive' && i % 4 === 0) {
        const chase = Math.pow((Math.sin(time * 2.5 - i * 0.42) + 1) / 2, 5);
        pulse *= 0.55 + chase * 0.8;
      }
      const rr0 = l.size * (2.4 + pulse * 2.1);
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, rr0);
      g.addColorStop(0, rgba(l.color, 0.72 * pulse)); g.addColorStop(0.28, rgba(l.color, 0.38 * pulse)); g.addColorStop(1, rgba(l.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(l.x, l.y, rr0, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.64 + pulse * 0.34})`; ctx.beginPath(); ctx.arc(l.x, l.y, Math.max(1.2, l.size * 0.46), 0, TAU); ctx.fill();
      if (l.kind === 'star') drawSparkStar(ctx, l.x, l.y, l.size * 1.9, l.size * 0.48, 4, l.color);
    });

    // Slow drifting light dust.
    const dustRng = mulberry32((profile.seed ^ 0xf00dcafe) >>> 0);
    for (let i = 0; i < 18; i++) {
      const bx = 95 + dustRng() * 710, by = 170 + dustRng() * 690, speed = 6 + dustRng() * 14, phase = dustRng() * TAU;
      const x = bx + Math.sin(time * 0.35 + phase) * 13, y = by - ((time * speed + i * 37) % 150) + 45;
      const fade = Math.sin(clamp(((time * speed + i * 37) % 150) / 150, 0, 1) * Math.PI);
      ctx.fillStyle = rgba(pal.accents[i % pal.accents.length], 0.34 * fade); ctx.beginPath(); ctx.arc(x, y, 1.2 + (i % 3) * 0.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawComposite(ctx, profile, rect, opts) {
    opts = opts || {};
    const time = opts.time == null ? 2.4 : opts.time;
    const alpha = opts.alpha == null ? 1 : opts.alpha;
    const scale = opts.scale == null ? 1 : opts.scale;
    const sway = opts.sway || 0;
    const w = rect.w, h = rect.h;
    const cx = rect.x + w * 0.5, by = rect.y + h;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, by + (opts.yOffset || 0));
    ctx.rotate(sway);
    ctx.scale((w / TW) * scale, (h / TH) * scale);
    ctx.drawImage(profile.layer, -TW / 2, -TH, TW, TH);
    ctx.translate(-TW / 2, -TH);
    drawDynamic(ctx, profile, time, alpha);
    ctx.restore();
  }

  function fitText(ctx, text, maxWidth, startSize, minSize, family, weight) {
    let size = startSize;
    while (size > minSize) {
      ctx.font = `${weight || 700} ${size}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    }
    return size;
  }

  function wrapLines(ctx, text, maxWidth) {
    const lines = [];
    let line = '';
    const noStart = '，。！？、；：）》”’';
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line && !noStart.includes(ch)) {
        lines.push(line); line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawSpacedText(ctx, text, x, y, spacing, align) {
    ctx.save();
    const chars = [...text];
    let total = 0;
    const widths = chars.map(ch => { const w = ctx.measureText(ch).width; total += w + spacing; return w; });
    total -= spacing;
    let cursor = align === 'center' ? x - total / 2 : x;
    ctx.textAlign = 'left';
    chars.forEach((ch, i) => { ctx.fillText(ch, cursor, y); cursor += widths[i] + spacing; });
    ctx.restore();
  }

  function paintExportBackground(ctx, profile) {
    const pal = profile.palette;
    const bg = ctx.createLinearGradient(0, 0, 0, 1440);
    bg.addColorStop(0, '#030817'); bg.addColorStop(0.48, '#081a3d'); bg.addColorStop(0.78, '#0b2640'); bg.addColorStop(1, '#050a18');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1440);

    const rng = mulberry32((profile.seed ^ 0xabc12345) >>> 0);
    [['#4c3ba5', 220, 360, 620, 0.24], [pal.aura[0], 850, 390, 560, 0.27], [pal.aura[2], 540, 760, 640, 0.20]].forEach(([c, x, y, r, a]) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1440);
    });

    for (let i = 0; i < 150; i++) {
      const x = rng() * 1080, y = rng() * 1040, r = 0.7 + rng() * 2.1, a = 0.25 + rng() * 0.65;
      ctx.fillStyle = `rgba(223,244,255,${a})`; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      if (i % 17 === 0) drawSparkStar(ctx, x, y, 6, 2, 4, pal.accents[i % pal.accents.length]);
    }

    // Layered distant mountains frame the tree without competing with it.
    ctx.fillStyle = '#07152d'; ctx.beginPath(); ctx.moveTo(0, 985); ctx.lineTo(0, 850); ctx.lineTo(150, 772); ctx.lineTo(274, 862); ctx.lineTo(420, 736); ctx.lineTo(565, 862); ctx.lineTo(730, 748); ctx.lineTo(880, 848); ctx.lineTo(1080, 720); ctx.lineTo(1080, 1040); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(169,208,236,.11)'; ctx.beginPath(); ctx.moveTo(0, 850); ctx.lineTo(150, 772); ctx.lineTo(205, 818); ctx.lineTo(274, 862); ctx.lineTo(420, 736); ctx.lineTo(475, 790); ctx.lineTo(565, 862); ctx.lineTo(730, 748); ctx.lineTo(786, 800); ctx.lineTo(880, 848); ctx.lineTo(1080, 720); ctx.lineTo(1080, 770); ctx.lineTo(0, 900); ctx.closePath(); ctx.fill();
    const snowGround = ctx.createLinearGradient(0, 955, 0, 1110); snowGround.addColorStop(0, 'rgba(33,72,105,.50)'); snowGround.addColorStop(1, 'rgba(5,10,24,0)'); ctx.fillStyle = snowGround; ctx.fillRect(0, 940, 1080, 220);

    // Tiny warm town on the horizon.
    for (let i = 0; i < 13; i++) {
      const x = 50 + i * 82 + (rng() - 0.5) * 24, y = 982 - rng() * 18, w = 25 + rng() * 26, h = 20 + rng() * 24;
      ctx.fillStyle = '#07101f'; ctx.fillRect(x, y - h, w, h); ctx.beginPath(); ctx.moveTo(x - 5, y - h); ctx.lineTo(x + w / 2, y - h - 14); ctx.lineTo(x + w + 5, y - h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba('#ffd589', 0.56 + rng() * 0.32); ctx.fillRect(x + 6, y - h + 8, 4, 5); if (w > 35) ctx.fillRect(x + w - 11, y - h + 8, 4, 5);
    }

    // Snow flurries.
    for (let i = 0; i < 58; i++) {
      ctx.fillStyle = `rgba(233,247,255,${0.06 + rng() * 0.18})`; ctx.beginPath(); ctx.arc(rng() * 1080, rng() * 1070, 1 + rng() * 3.4, 0, TAU); ctx.fill();
    }
  }

  function renderExportCanvas(profile) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1440;
    const ctx = canvas.getContext('2d');
    paintExportBackground(ctx, profile);
    const pal = profile.palette;

    const halo = ctx.createRadialGradient(540, 565, 50, 540, 565, 430);
    halo.addColorStop(0, rgba(pal.light[1], 0.20)); halo.addColorStop(0.48, rgba(pal.aura[0], 0.18)); halo.addColorStop(1, rgba(pal.aura[0], 0));
    ctx.fillStyle = halo; ctx.fillRect(40, 90, 1000, 950);

    drawComposite(ctx, profile, { x: 120, y: 82, w: 840, h: 934 }, { time: 2.65, sway: 0 });

    const fade = ctx.createLinearGradient(0, 960, 0, 1130);
    fade.addColorStop(0, 'rgba(5,10,24,0)'); fade.addColorStop(0.55, 'rgba(5,10,24,.82)'); fade.addColorStop(1, 'rgba(5,10,24,.98)');
    ctx.fillStyle = fade; ctx.fillRect(0, 950, 1080, 210);
    ctx.fillStyle = 'rgba(5,10,24,.96)'; ctx.fillRect(0, 1100, 1080, 340);

    // Top identity.
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    drawSparkStar(ctx, 76, 72, 13, 4.5, 4, pal.accents[0]);
    ctx.fillStyle = 'rgba(241,250,255,.94)'; ctx.font = '600 23px Georgia, "Times New Roman", serif'; drawSpacedText(ctx, 'SNOW INTO TREE', 105, 80, 4.5, 'left');
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(222,240,252,.68)'; ctx.font = '500 22px "Noto Serif SC", "Songti SC", "STSong", serif'; ctx.fillText('雪落成树 · 冬日限定', 1012, 79);
    ctx.restore();

    // Title block.
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(pal.accents[0], 0.94); ctx.font = '600 20px Georgia, serif';
    drawSpacedText(ctx, `TREE NO. ${profile.serial}  ·  ${profile.answers[4].label}`, 540, 1086, 3.5, 'center');

    const titleFamily = '"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif';
    const titleSize = fitText(ctx, `「${profile.title}」`, 940, 62, 40, titleFamily, 800);
    ctx.font = `800 ${titleSize}px ${titleFamily}`;
    const titleGrad = ctx.createLinearGradient(120, 0, 960, 0);
    titleGrad.addColorStop(0, mix(pal.accents[0], '#ffffff', 0.55)); titleGrad.addColorStop(0.5, '#ffffff'); titleGrad.addColorStop(1, mix(pal.accents[1], '#ffffff', 0.55));
    ctx.fillStyle = titleGrad; ctx.shadowColor = rgba(pal.accents[0], 0.35); ctx.shadowBlur = 20;
    const wrappedTitle = `「${profile.title}」`;
    ctx.fillText(wrappedTitle, 540, 1172);
    ctx.shadowBlur = 0;

    const lineGrad = ctx.createLinearGradient(190, 0, 890, 0); lineGrad.addColorStop(0, rgba(pal.accents[0], 0)); lineGrad.addColorStop(0.5, rgba(pal.accents[0], 0.8)); lineGrad.addColorStop(1, rgba(pal.accents[0], 0));
    ctx.strokeStyle = lineGrad; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(190, 1202); ctx.lineTo(890, 1202); ctx.stroke();

    ctx.font = '400 27px "Noto Serif SC", "Songti SC", "STSong", serif';
    ctx.fillStyle = 'rgba(233,244,252,.90)';
    const lines = wrapLines(ctx, profile.blessing, 850);
    const lineH = 45;
    const startY = 1256 - Math.max(0, lines.length - 2) * 10;
    lines.slice(0, 3).forEach((line, i) => ctx.fillText(line, 540, startY + i * lineH));

    // Footer identity, palette dots, and numbering.
    ctx.strokeStyle = 'rgba(208,232,247,.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(72, 1358); ctx.lineTo(1008, 1358); ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = '600 18px Georgia, serif'; ctx.fillStyle = 'rgba(229,244,252,.72)'; drawSpacedText(ctx, 'YOU CHOOSE · IT GROWS', 72, 1394, 3.2, 'left');
    ctx.textAlign = 'right'; ctx.font = '500 18px "Noto Serif SC", "Songti SC", "STSong", serif'; ctx.fillStyle = 'rgba(229,244,252,.66)'; ctx.fillText(`${profile.answers[3].label} · ${profile.answers[2].label}`, 1008, 1394);
    pal.accents.slice(0, 5).forEach((c, i) => { ctx.fillStyle = c; ctx.globalAlpha = 0.9 - i * 0.09; ctx.beginPath(); ctx.arc(498 + i * 12, 1388, 3.2, 0, TAU); ctx.fill(); }); ctx.globalAlpha = 1;
    return canvas;
  }

  function exportArtwork(profile) {
    return new Promise(resolve => {
      const canvas = renderExportCanvas(profile);
      if (canvas.toBlob) canvas.toBlob(blob => resolve({ blob, dataUrl: canvas.toDataURL('image/png') }), 'image/png', 1);
      else resolve({ blob: null, dataUrl: canvas.toDataURL('image/png') });
    });
  }

  window.SnowTree = {
    createProfile, drawComposite, drawDynamic, drawSparkStar, exportArtwork, renderExportCanvas, VIBES,
    paintExportBackground, fitText, wrapLines, drawSpacedText
  };
})();
