(function () {
  'use strict';

  const T = window.THREE;
  const TAU = Math.PI * 2;
  const V3 = (x, y, z) => new T.Vector3(x || 0, y || 0, z || 0);

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // V3 silhouettes: the fifth answer chooses a distinct structural family, not just a palette.
  const FORM_TWEAKS = {
    galaxy: { height: 1.065, radius: 0.87, density: 0.985, exponent: 1.07, asym: -0.02, sweep: 0.012, droop: -0.015, band: 1.12, tiers: 0, lean: 0.00 },
    festive: { height: 0.99, radius: 1.04, density: 1.055, exponent: 0.97, asym: -0.014, sweep: -0.012, droop: 0.02, band: 1.14, tiers: 0, lean: 0.00 },
    quirky: { height: 1.015, radius: 1.015, density: 0.94, exponent: 0.97, asym: 0.05, sweep: 0.06, droop: 0.0, band: 1.075, tiers: 0, lean: 0.02 },
    dreamy: { height: 1.025, radius: 1.01, density: 1.01, exponent: 0.96, asym: -0.01, sweep: 0.015, droop: 0.055, band: 1.055, tiers: 0, lean: 0.00 },
    wonder: { height: 1.04, radius: 0.99, density: 0.82, exponent: 0.98, asym: 0.03, sweep: 0.06, droop: 0.01, band: 0.92, tiers: 0, lean: 0.015 }
  };

  // Every earlier answer also bends the structure. These are deliberately small multipliers
  // layered on top of the existing seeded parameters, so identity remains deterministic.
  const WISH_TWEAKS = {
    courage: { height: 1.035, radius: 0.96, exponent: 1.055, band: 1.10 },
    joy: { radius: 1.045, density: 1.045, band: 1.18 },
    freedom: { sweep: 0.03, lean: 0.032, asym: 0.018 },
    luck: { radius: 1.025, density: 1.035, band: 1.30 },
    wealth: { radius: 1.025, density: 1.065, band: 1.08, exponent: 0.96 }
  };

  const COMPANION_TWEAKS = {
    cat: { asym: 0.02, droop: 0.035, sweep: 0.012 },
    penguin: { height: 1.025, radius: 0.96, asym: -0.02, sweep: -0.02 },
    fish: { sweep: 0.035, asym: 0.022, droop: -0.012 },
    robot: { angular: true, tiers: 1, band: 1.15, asym: -0.025 },
    bear: { radius: 1.035, height: 0.985, density: 1.02 }
  };

  const GIFT_TWEAKS = {
    savings: { density: 1.055, radius: 1.015 },
    travel: { sweep: 0.032, height: 1.02 },
    chance: { height: 1.025, radius: 0.985, tiers: 1 },
    health: { density: 1.025, radius: 1.012, height: 1.008 },
    bond: { asym: 0.018, band: 1.07, sweep: 0.012 }
  };

  function bezierPoint(b, u, out) {
    const m = 1 - u, a = m * m * m, c1 = 3 * m * m * u, c2 = 3 * m * u * u, d = u * u * u;
    return (out || new T.Vector3()).set(
      a * b.p0.x + c1 * b.p1.x + c2 * b.p2.x + d * b.p3.x,
      a * b.p0.y + c1 * b.p1.y + c2 * b.p2.y + d * b.p3.y,
      a * b.p0.z + c1 * b.p1.z + c2 * b.p2.z + d * b.p3.z
    );
  }

  function bezierTangent(b, u, out) {
    const m = 1 - u;
    return (out || new T.Vector3()).set(
      3 * m * m * (b.p1.x - b.p0.x) + 6 * m * u * (b.p2.x - b.p1.x) + 3 * u * u * (b.p3.x - b.p2.x),
      3 * m * m * (b.p1.y - b.p0.y) + 6 * m * u * (b.p2.y - b.p1.y) + 3 * u * u * (b.p3.y - b.p2.y),
      3 * m * m * (b.p1.z - b.p0.z) + 6 * m * u * (b.p2.z - b.p1.z) + 3 * u * u * (b.p3.z - b.p2.z)
    ).normalize();
  }

  class TreeStyleController {
    constructor(profile, tier) {
      this.profile = profile;
      this.tier = tier || 'high';
      const pal = profile.palette;
      this.palette = pal;
      this.colors = {
        dark: pal.dark, mid: pal.mid, light: pal.light, accents: pal.accents, garland: pal.garland,
        snow: pal.snow, trunk: pal.trunk, trunkLight: pal.trunkLight, aura: pal.aura
      };
      this.vibe = profile.vibeId;
      this.day = profile.dayId;
      this.wish = profile.wishId;
      this.companion = profile.companionId;
      this.gift = profile.giftId;
      this.phase = profile.phase;
      this.noisePhase = profile.noisePhase;

      this.height = clamp(4.55 + (profile.height - 1.0) * 1.9, 4.20, 5.25);
      this.radius = clamp(1.58 + (profile.width - 1.0) * 1.30, 1.30, 1.98);
      this.exponent = profile.exponent;
      this.tiers = profile.tiers;
      this.asym = profile.asym;
      this.sweep = profile.sweep;
      this.droop = profile.droop * 1.25;
      this.band = profile.band;
      this.density = profile.density;
      this.lean = profile.lean;

      const modifiers = {
        galaxy: { radius: 0.97, height: 1.05, density: 0.98, asym: 0.02, sweep: 0.02, foliage: 0.94, sparkle: 1.50, orbit: 4, ribbon: 1.24, metal: 0.68 },
        festive: { radius: 1.10, height: 0.97, density: 1.18, asym: 0.01, sweep: 0.00, foliage: 1.08, sparkle: 1.02, orbit: 1, ribbon: 1.06, metal: 0.66 },
        quirky: { radius: 1.02, height: 1.00, density: 0.98, asym: 0.11, sweep: 0.07, foliage: 0.88, sparkle: 1.15, orbit: 2, ribbon: 1.04, metal: 0.52 },
        dreamy: { radius: 1.05, height: 1.01, density: 1.08, asym: 0.02, sweep: 0.035, foliage: 1.00, sparkle: 1.22, orbit: 2, ribbon: 1.16, metal: 0.62 },
        wonder: { radius: 1.03, height: 1.04, density: 1.02, asym: 0.06, sweep: 0.15, foliage: 0.98, sparkle: 1.08, orbit: 3, ribbon: 1.28, metal: 0.58 }
      }[this.vibe] || { radius: 1, height: 1, density: 1, asym: 0, sweep: 0, foliage: 1, sparkle: 1, orbit: 2, ribbon: 1.1, metal: 0.56 };
      this.mod = modifiers;
      this.radius *= modifiers.radius;
      this.height *= modifiers.height;
      this.density *= modifiers.density;
      this.asym += modifiers.asym;
      this.sweep += modifiers.sweep;
      this.angular = profile.angular || this.vibe === 'quirky';

      const form = FORM_TWEAKS[this.vibe] || {};
      const wishForm = WISH_TWEAKS[this.wish] || {};
      const companionForm = COMPANION_TWEAKS[this.companion] || {};
      const giftForm = GIFT_TWEAKS[this.gift] || {};
      this.form = form;
      this.height *= form.height || 1;
      this.radius *= form.radius || 1;
      this.density *= form.density || 1;
      this.exponent = clamp(this.exponent * (form.exponent || 1), 0.48, 1.22);
      this.asym = clamp(this.asym + (form.asym || 0), -0.18, 0.38);
      this.sweep = clamp(this.sweep + (form.sweep || 0), -0.16, 0.50);
      this.droop = clamp(this.droop + (form.droop || 0), 0.62, 1.66);
      this.band *= form.band || 1;
      this.lean += form.lean || 0;
      this.tiers = clamp(Math.round(this.tiers + (form.tiers || 0)), 3, 12);
      // The first and fourth answers shape the spire too.
      for (const tweak of [wishForm, giftForm, companionForm]) {
        this.height *= tweak.height || 1;
        this.radius *= tweak.radius || 1;
        this.density *= tweak.density || 1;
        this.exponent = clamp(this.exponent * (tweak.exponent || 1), 0.48, 1.22);
        this.asym = clamp(this.asym + (tweak.asym || 0), -0.18, 0.38);
        this.sweep = clamp(this.sweep + (tweak.sweep || 0), -0.16, 0.50);
        this.droop = clamp(this.droop + (tweak.droop || 0), 0.62, 1.66);
        this.band *= tweak.band || 1;
        this.lean += tweak.lean || 0;
        this.tiers = clamp(this.tiers + (tweak.tiers || 0), 3, 12);
        this.angular = this.angular || !!tweak.angular;
      }
      // Keep the compounded answer modifiers within a stable, camera-friendly envelope.
      this.height = clamp(this.height, 4.15, 5.72);
      this.radius = clamp(this.radius, 1.08, 1.92);
      this.density = clamp(this.density, 0.72, 1.30);
      this.asym = clamp(this.asym, -0.16, 0.24);
      this.sweep = clamp(this.sweep, -0.14, 0.30);

      this.limits = {
        low: { sprigs: 900, baubles: 28, dust: 70, secondaryPerBranch: 1, radialSegments: 5 },
        medium: { sprigs: 1450, baubles: 38, dust: 100, secondaryPerBranch: 2, radialSegments: 5 },
        high: { sprigs: 2100, baubles: 48, dust: 140, secondaryPerBranch: 2, radialSegments: 6 }
      }[this.tier] || { sprigs: 1550, baubles: 48, dust: 140, secondaryPerBranch: 2, radialSegments: 6 };
    }

    centerAt(t, out) {
      t = clamp(t, 0, 1);
      const wave = Math.sin(Math.PI * t);
      let x = this.sweep * 1.22 * wave + this.lean * (t - 0.2) * 0.62 + 0.025 * Math.sin(t * 7 + this.phase);
      let z = this.sweep * 0.24 * Math.sin(t * Math.PI * 1.45 + this.phase);
      if (this.vibe === 'quirky') {
        x += 0.055 * Math.sin(t * Math.PI * 1.72 + this.phase) * wave + 0.022 * Math.sin(t * 4.6 + this.phase * 0.6) * wave;
        z += 0.065 * Math.sin(t * Math.PI * 1.45 + this.phase) * wave;
      } else if (this.vibe === 'wonder') {
        x += 0.065 * Math.pow(t, 1.25) * Math.sin(t * Math.PI * 1.55 + this.phase * 0.55) * wave + 0.025 * wave * Math.sin(t * 4.8 + this.phase);
        z += 0.07 * Math.sin(t * Math.PI * 1.45 + this.phase) * wave;
      } else if (this.vibe === 'galaxy') {
        x += 0.026 * Math.sin(t * 7.2 + this.phase) * wave;
        z += 0.03 * Math.sin(t * Math.PI * 1.5 + this.phase) * wave;
      } else if (this.vibe === 'dreamy') {
        x += 0.028 * Math.sin(t * 3.2 + this.phase) * wave;
        z += 0.035 * Math.sin(t * Math.PI * 1.3 + this.phase) * wave;
      }
      return (out || V3()).set(x, t * this.height, z);
    }

    radiusAt(t, angle) {
      t = clamp(t, 0, 1);
      if (t > 0.985) return 0.025;
      const wave = Math.sin(Math.PI * Math.min(1, t * 1.06 + 0.02));
      const belly = 0.76 + 0.24 * wave;
      let taper = Math.pow(1 - t, this.exponent);
      const band = 1 + (this.band + (this.angular ? 0.045 : 0)) * Math.cos(t * this.tiers * TAU + this.noisePhase);

      // Each activity adds a structural motif rather than a simple color change.
      if (this.day === 'game') {
        taper *= 0.94 + 0.10 * Math.pow(0.5 + 0.5 * Math.cos(t * this.tiers * TAU + 0.55), 2.2);
      } else if (this.day === 'book') {
        taper *= 0.90 + 0.10 * Math.pow(1 - t, 0.35);
      } else if (this.day === 'ball') {
        taper *= 1.02 + 0.06 * Math.sin(Math.PI * t);
      } else if (this.day === 'rest') {
        taper *= 0.92 + 0.17 * Math.pow(0.5 + 0.5 * Math.cos(t * this.tiers * TAU + 0.4), 2.0);
      }

      const wind = Math.cos(angle) * (0.45 + 0.55 * wave);
      const asym = 1 + this.asym * wind + (this.day === 'cycle' ? 0.05 * Math.sin(angle * 2 + t * 5) : 0);
      const ridges = 1 + 0.060 * Math.sin(angle * 3 + t * 5.5 + this.phase) + 0.032 * Math.sin(angle * 5 - t * 8.2 + this.noisePhase);
      const edge = 1 + 0.025 * Math.sin(t * 23 + angle * 2 + this.phase);
      let styled = taper * belly * band * asym * ridges * edge;
      if (this.vibe === 'galaxy') {
        // Tall and fine-waisted with a gentle starburst fluting, never a jagged spike.
        styled *= 1 + 0.026 * Math.sin(angle * 8 + t * 2.4 + this.phase) + 0.018 * Math.sin(t * 18 + angle * 3);
      } else if (this.vibe === 'festive') {
        // Full scalloped boughs: soft wide layers read as a rich, generous crown.
        const scallop = Math.pow(0.5 + 0.5 * Math.cos(t * this.tiers * TAU + this.noisePhase + 0.35), 1.8);
        styled *= 1 + 0.066 * scallop;
      } else if (this.vibe === 'quirky') {
        // A charming off-centre lean instead of a broken silhouette: still a full, readable pine.
        const lobe = Math.pow(0.5 + 0.5 * Math.cos(angle - 0.85 + t * 4.6 + this.phase), 1.55);
        styled *= 0.91 + 0.16 * lobe + 0.045 * Math.sin(angle * 2 - t * 5.2 + this.phase);
      } else if (this.vibe === 'dreamy') {
        // Layered glass skirts, soft and wide toward the lower crown.
        const tier = Math.pow(0.5 + 0.5 * Math.cos(t * 3.0 * Math.PI + this.phase * 0.4), 2.0);
        styled *= 0.966 + 0.076 * tier + 0.048 * Math.pow(0.5 + 0.5 * Math.cos(angle * 2 + t * 5.4 + this.noisePhase), 2.0);
      } else if (this.vibe === 'wonder') {
        // Wind-carved curves: airy and open, yet still a graceful, cohesive cone.
        styled *= 0.91 + 0.125 * (0.5 + 0.5 * Math.sin(angle * 2 + t * 5.4 + this.phase)) + 0.04 * Math.sin(angle * 3 - t * 3.2 + this.noisePhase);
      }
      return Math.max(0.022, this.radius * styled * 1.045);
    }
  }

  class BranchGenerator {
    static generate(profile, shape) {
      const rng = mulberry32((profile.seed ^ 0x87a31c5d) >>> 0);
      const primaries = [];
      const secondaries = [];
      let levels = clamp(Math.round(shape.tiers + 9 + (shape.density - 1) * 3), 12, 18);
      if (shape.vibe === 'galaxy') levels = clamp(levels + 2, 14, 20);
      else if (shape.vibe === 'festive') levels = clamp(levels + 1, 13, 18);
      else if (shape.vibe === 'quirky') levels = clamp(levels - 1, 12, 16);
      else if (shape.vibe === 'wonder') levels = clamp(levels - 3, 11, 15);
      let id = 0;
      for (let level = 0; level < levels; level++) {
        const levelN = level / (levels - 1);
        const baseT = 0.035 + levelN * 0.865;
        let count = baseT > 0.72 ? 2 : 3;
        if (shape.vibe === 'galaxy') count = baseT > 0.68 ? 2 : 3;
        else if (shape.vibe === 'wonder') count = baseT > 0.78 ? 1 : baseT > 0.48 ? 2 : 3;
        const baseAngle = level * 2.399963 + shape.phase * 0.35;
        for (let k = 0; k < count; k++) {
          const t = clamp(baseT + (rng() - 0.5) * 0.035, 0.025, 0.93);
          const angle = baseAngle + k * TAU / count + (rng() - 0.5) * 0.34;
          const depth = shape.vibe === 'quirky' ? 0.82 + rng() * 0.24
            : shape.vibe === 'wonder' ? 0.82 + rng() * 0.28
            : shape.vibe === 'galaxy' ? 0.84 + rng() * 0.22
            : shape.vibe === 'dreamy' ? 0.84 + rng() * 0.26
            : 0.78 + rng() * 0.30;
          const span = Math.max(0.11, shape.radiusAt(t, angle) * depth);
          const dir = V3(Math.cos(angle), 0, Math.sin(angle));
          const tangent = V3(-Math.sin(angle), 0, Math.cos(angle));
          const root = shape.centerAt(t);
          let curl;
          if (shape.vibe === 'wonder') curl = 0.035 + rng() * 0.08 + shape.sweep * 0.62;
          else if (shape.vibe === 'quirky') curl = (k % 2 ? 1 : -1) * (0.05 + rng() * 0.06) + (rng() - 0.5) * 0.12 + shape.sweep * 0.35;
          else if (shape.vibe === 'galaxy') curl = (k % 2 ? 1 : -1) * (0.03 + rng() * 0.055) + shape.sweep * 0.34;
          else curl = ((k % 2 ? 1 : -1) * (0.08 + rng() * 0.08) + shape.sweep * 0.52) * (shape.angular ? 1.25 : 1);
          let lift;
          if (shape.vibe === 'galaxy') lift = 0.15 + rng() * 0.17 + 0.05 * t;
          else if (shape.vibe === 'wonder') lift = 0.12 + rng() * 0.13 + 0.05 * t;
          else if (shape.vibe === 'quirky') lift = 0.10 + rng() * 0.12 + 0.04 * t;
          else if (shape.vibe === 'dreamy') lift = 0.055 + rng() * 0.11 + 0.03 * t;
          else lift = 0.10 + rng() * 0.13 + 0.05 * t;
          const p0 = root.clone().addScaledVector(dir, 0.025);
          const p1 = root.clone().addScaledVector(dir, span * 0.34).addScaledVector(tangent, curl * span * 0.16).add(V3(0, lift, 0));
          const p2 = root.clone().addScaledVector(dir, span * 0.72).addScaledVector(tangent, curl * span * 0.42).add(V3(0, lift * (shape.angular ? 0.24 : 0.62), 0));
          const p3 = root.clone().addScaledVector(dir, span).addScaledVector(tangent, curl * span * 0.68)
            .add(V3(0, 0.05 - span * (0.08 + shape.droop * 0.12) + (rng() - 0.5) * 0.09, 0));
          const thickness = clamp((0.034 + (1 - t) * 0.040) * (0.80 + span / Math.max(0.8, shape.radius * 1.2) * 0.24), 0.024, 0.086);
          const start = 0.09 + t * 0.28 + rng() * 0.025;
          const b = {
            id: id++, kind: 'primary', level, t, angle, span, depth, thickness,
            p0, p1, p2, p3, start, dur: 0.135 + rng() * 0.025,
            end: 0, layer: depth > 0.93 ? 2 : depth < 0.84 ? 0 : 1,
            hue: rng(), seed: (rng() * 0xffffffff) >>> 0
          };
          b.end = start + b.dur;
          primaries.push(b);
        }
      }

      primaries.sort((a, b) => a.t - b.t || a.angle - b.angle);
      const subCount = shape.vibe === 'wonder' ? 1 : shape.limits.secondaryPerBranch;
      primaries.forEach((primary, pi) => {
        const srng = mulberry32((profile.seed ^ Math.imul(pi + 11, 2654435761) ^ primary.seed) >>> 0);
        for (let s = 0; s < subCount; s++) {
          const u = clamp(0.32 + s * 0.28 + srng() * 0.16, 0.24, 0.88);
          const root = bezierPoint(primary, u);
          const tangent = bezierTangent(primary, u);
          const up = V3(0, 1, 0);
          const side = V3().crossVectors(up, tangent);
          if (side.lengthSq() < 0.001) side.set(Math.cos(primary.angle + 1.57), 0, Math.sin(primary.angle + 1.57));
          side.normalize();
          const sign = ((s + pi) % 2 === 0 ? 1 : -1);
          const length = Math.max(0.10, primary.span * (0.23 + srng() * 0.17) * (1 - u * 0.20));
          const dir = tangent.clone().multiplyScalar(0.24).addScaledVector(side, sign * (0.72 + srng() * 0.30)).add(V3(0, 0.20 + srng() * 0.20, 0)).normalize();
          const p0 = root.clone();
          const p1 = root.clone().addScaledVector(dir, length * 0.36).add(V3(0, 0.055 + srng() * 0.065, 0));
          const p2 = root.clone().addScaledVector(dir, length * 0.72).add(V3(0, 0.02 + srng() * 0.03, 0));
          const p3 = root.clone().addScaledVector(dir, length).add(V3(0, -length * (0.06 + srng() * 0.13), 0));
          const start = primary.start + primary.dur * 0.64 + srng() * 0.035;
          const b = {
            id: id++, kind: 'secondary', parent: primary.id, level: primary.level, t: primary.t, angle: primary.angle,
            span: length, depth: primary.depth * 0.95, thickness: primary.thickness * (0.40 + srng() * 0.10),
            p0, p1, p2, p3, start, dur: 0.105 + srng() * 0.025, end: 0, layer: primary.layer,
            hue: srng(), seed: (srng() * 0xffffffff) >>> 0
          };
          b.end = start + b.dur;
          secondaries.push(b);
        }
      });
      return { primaries, secondaries, all: primaries.concat(secondaries) };
    }
  }

  class FoliageGenerator {
    static generate(profile, shape, branches, colors) {
      const rng = mulberry32((profile.seed ^ 0x1f0a9e37) >>> 0);
      const raw = [];
      const max = shape.limits.sprigs;
      const density = clamp(shape.density * shape.mod.foliage, 0.30, 1.42);
      const styleWidth = shape.vibe === 'galaxy' ? 0.92 : shape.vibe === 'wonder' ? 0.88 : shape.vibe === 'festive' ? 1.02 : shape.vibe === 'dreamy' ? 1.035 : shape.vibe === 'quirky' ? 1.02 : 1.0;
      const styleLength = shape.vibe === 'galaxy' ? 1.045 : shape.vibe === 'wonder' ? 1.12 : shape.vibe === 'festive' ? 1.02 : shape.vibe === 'dreamy' ? 1.06 : shape.vibe === 'quirky' ? 1.02 : 1.0;
      const palette = {
        dark: colors.dark.map(c => new T.Color(c)),
        mid: colors.mid.map(c => new T.Color(c)),
        light: colors.light.map(c => new T.Color(c)),
        snow: new T.Color(colors.snow),
        accents: colors.accents.map(c => new T.Color(c))
      };
      const up = V3(0, 1, 0);
      const tempColor = new T.Color();
      const rollQuat = new T.Quaternion();

      branches.all.forEach((branch, branchIndex) => {
        const isPrimary = branch.kind === 'primary';
        const samples = clamp(Math.round(branch.span * (isPrimary ? 34.0 : 38.0) * density), isPrimary ? 6 : 4, isPrimary ? 48 : 29);
        const brng = mulberry32((profile.seed ^ Math.imul(branchIndex + 31, 2246822519) ^ branch.seed) >>> 0);
        for (let i = 0; i < samples; i++) {
          const u = clamp((isPrimary ? 0.12 : 0.05) + (i + brng() * 0.72) / samples * (isPrimary ? 0.88 : 0.94), 0.04, 0.995);
          const pos = bezierPoint(branch, u);
          const tangent = bezierTangent(branch, u);
          const side = V3().crossVectors(up, tangent);
          if (side.lengthSq() < 0.001) side.set(Math.cos(branch.angle + 1.57), 0, Math.sin(branch.angle + 1.57));
          side.normalize();
          const center = shape.centerAt(branch.t);
          const radial = V3(pos.x - center.x, 0.06, pos.z - center.z);
          if (radial.lengthSq() < 0.001) radial.set(Math.cos(branch.angle), 0.1, Math.sin(branch.angle));
          radial.normalize();
          const sideAmt = (brng() - 0.5) * 0.70;
          const dir = tangent.clone().multiplyScalar(0.54 + brng() * 0.22)
            .addScaledVector(radial, 0.20 + brng() * 0.42)
            .addScaledVector(side, sideAmt)
            .add(V3(0, (brng() - 0.28) * 0.48, 0)).normalize();
          const quat = new T.Quaternion().setFromUnitVectors(up, dir);
          rollQuat.setFromAxisAngle(up, brng() * TAU);
          quat.multiply(rollQuat);
          const topFade = 1 - clamp(branch.t * 0.25, 0, 0.22);
          const width = (0.30 + brng() * 0.27) * shape.mod.foliage * topFade * styleWidth;
          const length = (0.48 + brng() * 0.43) * shape.mod.foliage * topFade * styleLength;
          const depth = width * (0.72 + brng() * 0.24);
          const scale = V3(width, length, depth);
          const lifted = pos.clone().addScaledVector(radial, (brng() - 0.5) * 0.05).add(V3(0, (brng() - 0.5) * 0.04, 0));

          const gradeOffset = shape.vibe === 'wonder' ? 0.06 : shape.vibe === 'galaxy' ? -0.025 : shape.vibe === 'dreamy' ? -0.015 : shape.vibe === 'festive' ? 0.015 : 0;
          const grade = branch.t * 0.68 + u * 0.22 + brng() * 0.10 + gradeOffset + (branch.layer === 0 ? -0.07 : branch.layer === 2 ? 0.06 : 0);
          let baseColor;
          if (grade < 0.19) baseColor = palette.dark[(brng() * palette.dark.length) | 0];
          else if (grade < 0.50) baseColor = palette.mid[(brng() * palette.mid.length) | 0];
          else baseColor = palette.light[(brng() * palette.light.length) | 0];
          if (brng() < 0.032) baseColor = palette.accents[(brng() * palette.accents.length) | 0];
          tempColor.copy(baseColor).multiplyScalar((0.90 + brng() * 0.25) * (branch.layer === 0 ? 0.88 : 1));
          if (brng() < 0.06) tempColor.lerp(palette.snow, 0.24 + brng() * 0.28);
          if (shape.vibe === 'dreamy') tempColor.multiplyScalar(0.88);

          const start = 0.155 + 0.44 * (branch.start * 0.42 + branch.end * 0.44 + (1 - u) * 0.14) + brng() * 0.035;
          raw.push({ pos: lifted, quat, scale, color: tempColor.clone(), start, dur: 0.085 + brng() * 0.022, layer: branch.layer, branchT: branch.t, phase: brng() * TAU });
        }
      });

      // Deterministic uniform thinning preserves the whole silhouette while honoring device limits.
      raw.sort((a, b) => a.start - b.start || a.pos.y - b.pos.y);
      let list = raw;
      if (raw.length > max) {
        const step = raw.length / max;
        list = [];
        for (let i = 0; i < max; i++) list.push(raw[Math.min(raw.length - 1, Math.floor(i * step))]);
      }
      return list;
    }
  }

  class OrnamentGenerator {
    static _attach(rng, branches, used, options) {
      const list = branches.filter(b => b.t >= (options.tMin == null ? 0.08 : options.tMin) && b.t <= (options.tMax == null ? 0.88 : options.tMax));
      let fallback = null, best = null, bestScore = Infinity;
      for (let tries = 0; tries < 260; tries++) {
        const b = list[(rng() * list.length) | 0];
        if (!b) break;
        // Signature charms are display pieces: bias them toward the camera-facing side
        // so a fresh final page already shows "what I chose" without hunting behind branches.
        if (options.frontOnly && Math.sin(b.angle) < -0.22) continue;
        const u = lerp(options.uMin == null ? 0.34 : options.uMin, options.uMax == null ? 0.96 : options.uMax, rng());
        const pos = bezierPoint(b, u);
        pos.x += (rng() - 0.5) * 0.07; pos.y += (rng() - 0.5) * 0.07; pos.z += (rng() - 0.5) * 0.07;
        const cand = { pos, branch: b, u };
        if (!fallback) fallback = cand;
        let okay = true;
        const need = options.minDist || 0.24;
        for (let i = 0; i < used.length; i++) {
          if (pos.distanceToSquared(used[i].pos) < need * need) { okay = false; break; }
        }
        if (!okay) continue;
        if (options.preferT == null) return cand;
        const score = Math.abs(b.t - options.preferT) * 1.45 + rng() * 0.085;
        if (score < bestScore) { bestScore = score; best = cand; }
        if (score < 0.06) return cand;
      }
      return best || fallback || { pos: V3(0.3, 2, 0), branch: list[0] || branches[0], u: 0.6 };
    }

    static generate(profile, shape, branches, colors) {
      const rng = mulberry32((profile.seed ^ 0x6d2b79f5) >>> 0);
      const attachBranches = branches.primaries.concat(branches.secondaries.filter(b => b.t > 0.07));
      const used = [];
      const ornaments = [];
      const answers = profile.answers;

      const addSpecial = (group, id, idx, radius, minDist, preferT) => {
        const hit = OrnamentGenerator._attach(rng, attachBranches, used, { uMin: group === 'companion' ? 0.42 : 0.30, uMax: 0.97, minDist, tMin: 0.08, tMax: 0.86, preferT, frontOnly: true });
        const center = shape.centerAt(hit.branch.t);
        const normal = V3(hit.pos.x - center.x, 0.16, hit.pos.z - center.z).normalize();
        // Stand proud of the needle collar so each answer reads as a real, graspable charm.
        const surface = hit.pos.clone().addScaledVector(normal, radius * 0.72 + 0.085);
        const rec = {
          type: 'medallion', group, id, answerIndex: idx, pos: surface, normal, radius,
          color: answers[idx].accent, glow: answers[idx].glow || answers[idx].accent,
          start: 0.50 + rng() * 0.16, dur: 0.10, seed: rng(), phase: rng() * TAU
        };
        used.push(rec); ornaments.push(rec);
        return rec;
      };

      const specs = [];
      // Curated counts: enough copies to make every answer unmistakable, while leaving
      // quiet space so the conifer silhouette stays the hero instead of a charm pile.
      const tierCounts = shape.tier === 'low'
        ? { companion: 2, activity: 1, gift: 1, wish: 2 }
        : shape.tier === 'medium'
          ? { companion: 3, activity: 2, gift: 2, wish: 2 }
          : { companion: 4, activity: 3, gift: (shape.gift === 'health' || shape.day === 'rest') ? 4 : 3, wish: 3 + ((rng() * 2) | 0) };
      const counts = [
        ['companion', answers[2].id, 2, tierCounts.companion, 0.35, 0.228],
        ['activity', answers[1].id, 1, tierCounts.activity, 0.33, 0.208],
        ['gift', answers[3].id, 3, tierCounts.gift, 0.32, 0.202]
      ];
      counts.forEach(row => { for (let i = 0; i < row[3]; i++) specs.push(row); });
      // Shuffle deterministically so different answer families are spread around the whole tree.
      for (let i = specs.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const tmp = specs[i]; specs[i] = specs[j]; specs[j] = tmp; }
      specs.forEach((row, i) => {
        const level = 0.15 + 0.65 * ((i + 0.5) / specs.length) + (rng() - 0.5) * 0.025;
        addSpecial(row[0], row[1], row[2], row[5] + rng() * 0.018, row[4], level);
      });

      const starCount = tierCounts.wish;
      for (let i = 0; i < starCount; i++) {
        const level = 0.17 + 0.63 * ((i + 0.55) / starCount) + (rng() - 0.5) * 0.025;
        const hit = OrnamentGenerator._attach(rng, attachBranches, used, { uMin: 0.26, uMax: 0.97, minDist: 0.275, tMin: 0.1, tMax: 0.9, preferT: level, frontOnly: true });
        const center = shape.centerAt(hit.branch.t);
        const radius = 0.145 + rng() * 0.045, normal = V3(hit.pos.x - center.x, 0.24, hit.pos.z - center.z).normalize();
        const rec = {
          type: 'star', group: 'wish', id: profile.wishId, answerIndex: 0, pos: hit.pos.clone().addScaledVector(normal, radius * 0.72 + 0.085),
          normal, radius, color: colors.accents[(i + 1) % colors.accents.length], glow: answers[0].glow,
          start: 0.55 + rng() * 0.14, dur: 0.085, seed: rng(), phase: rng() * TAU
        };
        used.push(rec); ornaments.push(rec);
      }

      const target = Math.round(clamp((shape.vibe === 'festive' ? 35 : 26) + rng() * 6 + (shape.density - 0.95) * 18, 22, 42));
      const baubleTarget = Math.min(target, shape.limits.baubles + 3);
      const accentPool = [answers[0].accent].concat(colors.accents, colors.garland);
      let guard = 0;
      while (used.length < baubleTarget && guard++ < baubleTarget * 4) {
        const hit = OrnamentGenerator._attach(rng, attachBranches, used, { uMin: 0.24, uMax: 0.975, minDist: 0.23, tMin: 0.055, tMax: 0.91 });
        const roll = rng();
        const kind = roll < 0.13 ? 'drop' : roll < 0.31 ? 'facet' : roll < 0.40 ? 'ring' : 'round';
        const radius = (kind === 'facet' ? 0.095 : 0.085) + rng() * 0.072;
        const center = shape.centerAt(hit.branch.t);
        const normal = V3(hit.pos.x - center.x, 0.12, hit.pos.z - center.z).normalize();
        const rec = {
          type: 'bauble', group: 'bauble', kind, pos: hit.pos.clone().addScaledVector(normal, radius * 0.44 + 0.035).add(V3(0, -0.015, 0)),
          normal,
          radius, color: accentPool[(rng() * accentPool.length) | 0], glow: colors.accents[0],
          start: 0.50 + rng() * 0.21, dur: 0.085 + rng() * 0.025, seed: rng(), phase: rng() * TAU,
          glossy: rng() < 0.70
        };
        used.push(rec); ornaments.push(rec);
      }

      // Five orbit seals keep every answer visible as a persistent visual signature.
      const seals = answers.map((answer, i) => {
        const angle = i * TAU / 5 + 0.34 + shape.phase * 0.14;
        const orbitRadius = shape.radius * (1.40 + (i % 2) * 0.12) + 0.14;
        const y = shape.height * (0.48 + (i % 3) * 0.085) + Math.sin(i * 1.8) * 0.12;
        return {
          type: 'choice-seal', group: 'choice', id: answer.id, answerIndex: i, pos: V3(Math.cos(angle) * orbitRadius, y, Math.sin(angle) * orbitRadius),
          orbitAngle: angle, orbitRadius, orbitY: y, radius: 0.155 + (i === 4 ? 0.02 : 0), color: answer.accent, glow: answer.glow,
          start: 0.67 + i * 0.012, dur: 0.12, seed: rng(), phase: rng() * TAU
        };
      });
      return { ornaments, seals, total: ornaments.length };
    }
  }

  class LightingGenerator {
    static generate(profile, shape, colors) {
      const rng = mulberry32((profile.seed ^ 0x4c1f7a11) >>> 0);
      const wrapCount = (shape.vibe === 'wonder' || shape.vibe === 'quirky') ? 1 : (profile.wraps || 2);
      const ribbons = [];
      const lights = [];
      let totalLights = 0;
      for (let wrap = 0; wrap < wrapCount; wrap++) {
        const turns = wrapCount === 1 ? 4.35 : 3.55 + wrap * 0.34;
        const phase = shape.phase + wrap * 2.08 + 0.38;
        const dir = wrap % 2 === 0 ? 1 : -1;
        const points = [];
        const n = 180;
        for (let i = 0; i <= n; i++) {
          const t = lerp(0.048, 0.905, i / n);
          const angle = phase + dir * t * turns * TAU;
          const radius = shape.radiusAt(t, angle) * 0.925 + 0.055;
          const c = shape.centerAt(t);
          points.push(V3(c.x + Math.cos(angle) * radius, c.y + Math.sin(angle * 1.25 + wrap) * 0.052 + 0.035, c.z + Math.sin(angle) * radius));
        }
        ribbons.push({ points, wrap, color: colors.garland[wrap % colors.garland.length], color2: colors.garland[(wrap + 1) % colors.garland.length] });
        for (let i = 6; i < points.length - 5; i += wrapCount === 1 ? 6 : 7) {
          const p = points[i];
          lights.push({
            pos: p.clone(), color: colors.accents[(i + wrap * 2) % colors.accents.length],
            phase: i * 0.71 + wrap * 1.8 + rng() * 0.4,
            size: (shape.vibe === 'festive' ? 0.21 : shape.vibe === 'galaxy' ? 0.185 : 0.165) * shape.mod.sparkle * (0.82 + rng() * 0.36),
            order: totalLights / Math.max(1, 42 * wrapCount), start: 0.64 + rng() * 0.025
          });
          totalLights++;
        }
      }
      lights.sort((a, b) => a.order - b.order);
      lights.forEach((l, i) => {
        const ratio = lights.length > 1 ? i / (lights.length - 1) : 0;
        l.order = ratio;
        l.start = 0.64 + ratio * 0.18 + rng() * 0.012;
      });
      return { ribbons, lights };
    }
  }

  class AtmosphereGenerator {
    static generate(profile, shape, colors) {
      const rng = mulberry32((profile.seed ^ 0xabc0de55) >>> 0);
      const dust = [];
      const count = shape.limits.dust;
      for (let i = 0; i < count; i++) {
        const ang = rng() * TAU, radius = shape.radius * (0.72 + rng() * 0.95);
        dust.push({
          pos: V3(Math.cos(ang) * radius, shape.height * (0.05 + rng() * 1.08), Math.sin(ang) * radius),
          angle: ang, orbitRadius: radius, baseY: shape.height * (0.05 + rng() * 1.08),
          speed: (0.10 + rng() * 0.26) * (rng() > 0.5 ? 1 : -1), phase: rng() * TAU,
          size: (0.07 + rng() * 0.15) * shape.mod.sparkle,
          color: (i % 4 === 0 ? colors.garland : colors.accents)[(rng() * (i % 4 === 0 ? colors.garland.length : colors.accents.length)) | 0],
          start: 0.64 + rng() * 0.30
        });
      }
      const rings = [];
      const ringCount = { galaxy: 2, festive: 1, quirky: 1, dreamy: 2, wonder: 2 }[shape.vibe] == null ? shape.mod.orbit : { galaxy: 2, festive: 1, quirky: 1, dreamy: 2, wonder: 2 }[shape.vibe];
      for (let i = 0; i < ringCount; i++) {
        rings.push({
          radius: shape.radius * (1.42 + i * 0.24), y: shape.height * (0.42 + (i % 3) * 0.105),
          tiltX: 1.08 + (i % 3) * 0.15 + rng() * 0.18, tiltZ: -0.34 + i * 0.23 + rng() * 0.15,
          color: colors.garland[i % colors.garland.length], speed: (0.07 + i * 0.018) * (i % 2 ? -1 : 1),
          start: 0.73 + i * 0.035, alpha: 0.145 - i * 0.032, phase: rng() * TAU
        });
      }
      return { dust, rings };
    }
  }

  window.SnowThreeGenerators = {
    TAU, clamp, lerp, smooth, mulberry32, bezierPoint, bezierTangent,
    TreeStyleController, BranchGenerator, FoliageGenerator, OrnamentGenerator, LightingGenerator, AtmosphereGenerator
  };
})();
