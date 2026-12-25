(function () {
  'use strict';

  const T = window.THREE;
  if (!T) return;

  const TAU = Math.PI * 2;
  const GOLD = '#ffd36a';
  const CREAM = '#e8cfa3';
  const INK = '#132039';
  const builders = {};
  const accents = {
    courage: '#ff8fa5', joy: '#ffd166', freedom: '#73e6f4', luck: '#78efa4', wealth: '#ffc857',
    game: '#b58cff', book: '#ff9b78', cycle: '#63dcff', ball: '#ff855f', rest: '#9ebdff',
    cat: '#ffafd0', penguin: '#72d9f5', fish: '#59e6bf', robot: '#b4a0ff', bear: '#e6a16b',
    savings: '#ffd166', travel: '#68ceff', chance: '#ff8bd8', health: '#ff7187', bond: '#ff9dce'
  };

  function color(value) { return value instanceof T.Color ? value : new T.Color(value); }
  function mix(a, b, t) { return color(a).lerp(color(b), t); }
  function shade(c, factor) { return color(c).multiplyScalar(factor); }

  function mat(value, opts) {
    opts = opts || {};
    const c = color(value);
    return new T.MeshStandardMaterial({
      color: c,
      roughness: opts.roughness == null ? 0.42 : opts.roughness,
      metalness: opts.metalness == null ? 0.34 : opts.metalness,
      emissive: opts.emissive == null ? c : color(opts.emissive),
      emissiveIntensity: (opts.glow == null ? 0.24 : opts.glow) * 0.70,
      transparent: opts.opacity != null && opts.opacity < 1,
      opacity: opts.opacity == null ? 1 : opts.opacity,
      side: opts.side == null ? T.FrontSide : opts.side,
      depthWrite: opts.depthWrite !== false
    });
  }

  function glowMat(value, opacity) {
    return new T.MeshBasicMaterial({ color: color(value), transparent: opacity != null, opacity: opacity == null ? 1 : opacity, toneMapped: false, depthWrite: false, blending: T.AdditiveBlending });
  }

  function add(parent, geo, material, p, r, s) {
    const mesh = new T.Mesh(geo, material);
    p = p || [0, 0, 0]; r = r || [0, 0, 0]; s = s == null ? [1, 1, 1] : s;
    mesh.position.set(p[0], p[1], p[2]);
    mesh.rotation.set(r[0], r[1], r[2]);
    if (typeof s === 'number') mesh.scale.setScalar(s); else mesh.scale.set(s[0], s[1], s[2]);
    parent.add(mesh);
    return mesh;
  }

  function tubeBetween(parent, a, b, radius, material, radiusEnd) {
    const va = new T.Vector3(a[0], a[1], a[2]), vb = new T.Vector3(b[0], b[1], b[2]);
    const delta = vb.clone().sub(va), len = delta.length();
    const mesh = new T.Mesh(new T.CylinderGeometry(radiusEnd == null ? radius : radiusEnd, radius, len, 6, 1), material);
    mesh.position.copy(va).add(vb).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    parent.add(mesh);
    return mesh;
  }

  function extrude(shape, depth, bevel, curveSegments) {
    const geo = new T.ExtrudeGeometry(shape, {
      depth: depth == null ? 0.18 : depth,
      curveSegments: curveSegments == null ? 8 : curveSegments,
      bevelEnabled: (bevel == null ? 0.04 : bevel) > 0,
      bevelSize: bevel == null ? 0.04 : bevel,
      bevelThickness: bevel == null ? 0.04 : bevel,
      bevelSegments: 2
    });
    geo.center();
    return geo;
  }

  function starShape(points, outer, inner) {
    const s = new T.Shape();
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / points, rr = i % 2 ? inner : outer;
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  function starGeo(points, outer, inner, depth, bevel) {
    return extrude(starShape(points, outer, inner), depth == null ? 0.18 : depth, bevel == null ? 0.045 : bevel, 2);
  }

  function roundedRectShape(w, h, r) {
    const x = -w / 2, y = -h / 2, s = new T.Shape();
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    s.closePath();
    return s;
  }

  function roundedBoxGeo(w, h, r, depth, bevel) {
    return extrude(roundedRectShape(w, h, r), depth, bevel == null ? 0.035 : bevel);
  }

  function heartShape() {
    const s = new T.Shape();
    s.moveTo(0, -0.94);
    s.bezierCurveTo(-0.26, -0.64, -1.0, -0.12, -1.0, 0.34);
    s.bezierCurveTo(-1.0, 0.84, -0.46, 1.04, 0, 0.56);
    s.bezierCurveTo(0.46, 1.04, 1.0, 0.84, 1.0, 0.34);
    s.bezierCurveTo(1.0, -0.12, 0.26, -0.64, 0, -0.94);
    return s;
  }

  function heartGeo(depth, bevel) {
    return extrude(heartShape(), depth == null ? 0.24 : depth, bevel == null ? 0.06 : bevel, 10);
  }

  /* ── 第一题：愿望 ─────────────────────────────────────────── */

  builders.courage = function (accent, glow) {
    const g = new T.Group();
    const main = mat(accent, { roughness: 0.17, metalness: 0.48, glow: 0.52 });
    const ice = mat(mix(accent, '#ffffff', 0.56), { roughness: 0.12, metalness: 0.30, glow: 0.80 });
    const s = new T.Shape();
    [[0.12, 1.30], [-0.64, 0.09], [-0.13, 0.09], [-0.32, -1.28], [0.68, 0.22], [0.17, 0.22], [0.52, 1.30]]
      .forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
    s.closePath();
    const bolt = add(g, extrude(s, 0.24, 0.055, 1), main, [0, 0, -0.08]);
    const core = add(g, new T.OctahedronGeometry(0.28, 0), ice, [0.12, 0.15, 0.25], [0, 0, 0.45], [0.7, 1.42, 0.60]);
    const sparks = new T.Group(); g.add(sparks);
    [[-0.48, 0.40, 0.20, 0.085], [0.36, -0.52, 0.17, 0.075], [0.12, 0.91, 0.12, 0.055], [-0.17, -0.86, 0.14, 0.05]].forEach((p, i) => {
      add(sparks, new T.OctahedronGeometry(p[3], 0), ice, [p[0], p[1], p[2]], [0, 0, i * 0.6]);
    });
    g.userData.tick = function (time, excite) {
      const beat = 1 + Math.sin(time * 2.1) * 0.045 + excite * (0.12 + 0.16 * Math.abs(Math.sin(time * 9)));
      g.scale.set(beat, beat, beat);
      bolt.rotation.z = Math.sin(time * 0.8) * 0.045 + excite * Math.sin(time * 12) * 0.25;
      core.rotation.z = 0.45 + time * 0.5 + excite * time * 2.5;
      sparks.children.forEach((m, i) => { m.rotation.z = time * (0.6 + i * 0.14); m.scale.setScalar(0.85 + 0.25 * Math.sin(time * 2.4 + i)); });
    };
    return g;
  };

  builders.joy = function (accent, glow) {
    const g = new T.Group();
    const warm = mat(mix(accent, '#fff3c0', 0.24), { roughness: 0.24, metalness: 0.46, glow: 0.40 });
    const pale = mat(mix(accent, '#ffffff', 0.68), { roughness: 0.20, metalness: 0.25, glow: 0.70 });
    const rays = new T.Group(); g.add(rays);
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16, len = i % 2 ? 0.48 : 0.68;
      const ray = add(rays, new T.ConeGeometry(i % 2 ? 0.055 : 0.075, len, 4, 1), i % 2 ? pale : warm,
        [Math.cos(a) * (0.32 + len * 0.46), Math.sin(a) * (0.32 + len * 0.46), i % 2 ? -0.02 : 0.04], [0, 0, a - Math.PI / 2]);
      if (i % 4 === 0) add(rays, new T.OctahedronGeometry(0.065, 0), pale, [Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0]);
    }
    add(g, new T.IcosahedronGeometry(0.36, 2), warm, [0, 0, 0.06]);
    add(g, new T.SphereGeometry(0.21, 14, 10), pale, [0, 0, 0.29], [0, 0, 0], [1, 1, 0.55]);
    const ring = add(g, new T.TorusGeometry(0.72, 0.024, 6, 40), pale, [0, 0, 0]);
    g.userData.tick = function (time, excite) {
      rays.rotation.z = time * 0.22 + excite * time * 1.3;
      ring.rotation.x = Math.sin(time * 0.8) * 0.35 + 0.55;
      ring.rotation.y = Math.cos(time * 0.55) * 0.30;
      const s = 1 + Math.sin(time * 2.2) * 0.04 + excite * (0.16 + 0.10 * Math.sin(time * 12));
      g.scale.set(s, s, s);
    };
    return g;
  };

  builders.freedom = function (accent, glow) {
    const g = new T.Group();
    const main = mat(mix(accent, '#ffffff', 0.42), { roughness: 0.30, metalness: 0.20, glow: 0.42, side: T.DoubleSide });
    const deep = mat(mix(accent, '#3457aa', 0.40), { roughness: 0.36, metalness: 0.30, glow: 0.26, side: T.DoubleSide });
    const wingShape = new T.Shape();
    wingShape.moveTo(0, 0.04);
    wingShape.bezierCurveTo(0.28, 0.60, 0.86, 0.84, 1.34, 0.62);
    wingShape.bezierCurveTo(1.10, 0.34, 0.80, 0.05, 0.54, -0.22);
    wingShape.bezierCurveTo(0.35, -0.12, 0.14, -0.03, 0, 0.04);
    const wingGeo = extrude(wingShape, 0.075, 0.025, 10);
    const right = new T.Group(), left = new T.Group();
    right.position.set(0.10, 0.14, 0); left.position.set(-0.10, 0.14, 0);
    add(right, wingGeo, main, [0.04, 0, 0.02]);
    add(left, wingGeo, main, [-0.04, 0, 0.02], [0, 0, 0], [-1, 1, 1]);
    g.add(right, left);
    add(g, new T.OctahedronGeometry(0.25, 0), deep, [0, -0.02, 0.04], [0, 0, 0], [0.72, 1.30, 0.80]);
    add(g, new T.ConeGeometry(0.14, 0.42, 4), deep, [0, -0.37, -0.02], [0, 0, 0], [1, 1, 0.72]);
    const spark = add(g, new T.OctahedronGeometry(0.07, 0), mat('#fff8cf', { glow: 1, roughness: 0.2 }), [0.20, 0.42, 0.22]);
    g.userData.tick = function (time, excite) {
      const flap = Math.sin(time * 2.25) * 0.23 + excite * 0.75 * Math.sin(time * 14);
      right.rotation.z = 0.14 + flap; left.rotation.z = -0.14 - flap;
      g.position.y = Math.sin(time * 1.65) * 0.05 + excite * 0.10 * Math.sin(time * 10);
      g.rotation.z = Math.sin(time * 0.8) * 0.075;
      spark.rotation.z = time * 1.3;
    };
    return g;
  };

  builders.luck = function (accent, glow) {
    const g = new T.Group();
    const leafMat = mat(mix(accent, '#d8ffa2', 0.22), { roughness: 0.30, metalness: 0.28, glow: 0.36, side: T.DoubleSide });
    const lightMat = mat(mix(accent, '#ffffff', 0.50), { roughness: 0.22, metalness: 0.30, glow: 0.52, side: T.DoubleSide });
    const leaves = new T.Group(); g.add(leaves);
    const geo = heartGeo(0.20, 0.055);
    for (let i = 0; i < 4; i++) {
      const leaf = new T.Group(); leaf.rotation.z = i * Math.PI / 2;
      add(leaf, geo, i % 2 ? leafMat : lightMat, [0, 0.69, 0], [0, 0, 0], [0.59, 0.60, 1]);
      leaves.add(leaf);
    }
    add(g, new T.SphereGeometry(0.17, 14, 10), mat(GOLD, { metalness: 0.74, roughness: 0.22, glow: 0.30 }), [0, 0, 0.10]);
    const stem = tubeBetween(g, [0, -0.09, -0.01], [0.21, -0.93, -0.02], 0.055, leafMat, 0.035);
    add(g, new T.TorusGeometry(0.90, 0.018, 5, 44), glowMat(mix(glow, '#ffffff', 0.35), 0.55), [0, 0, -0.09], [0.1, 0, 0]);
    g.userData.tick = function (time, excite) {
      leaves.rotation.z = Math.sin(time * 0.9) * 0.10 + excite * Math.sin(time * 9) * 0.35;
      const s = 1 + Math.sin(time * 1.8) * 0.035 + excite * 0.14;
      g.scale.set(s, s, s);
      stem.rotation.z = Math.sin(time * 1.2) * 0.04;
    };
    return g;
  };

  builders.wealth = function (accent, glow) {
    const g = new T.Group();
    const gold = mat(mix(accent, GOLD, 0.34), { roughness: 0.16, metalness: 0.82, glow: 0.32 });
    const bright = mat('#fff2b2', { roughness: 0.12, metalness: 0.58, glow: 0.72 });
    const rose = mat(mix(accent, '#ff9ee5', 0.56), { roughness: 0.16, metalness: 0.62, glow: 0.42 });
    const halo = add(g, new T.TorusGeometry(0.77, 0.055, 8, 40), gold, [0, 0, -0.18], [0.44, 0.16, 0]);
    const gem = new T.Group(); g.add(gem);
    add(gem, new T.OctahedronGeometry(0.53, 0), gold, [0, 0.02, 0.08], [0, 0.40, 0], [0.84, 1.30, 0.84]);
    add(gem, new T.OctahedronGeometry(0.25, 0), bright, [0.04, 0.13, 0.31], [0, 0.40, 0.2], [0.68, 1.12, 0.55]);
    add(gem, new T.OctahedronGeometry(0.14, 0), rose, [-0.28, -0.21, 0.20], [0, 0, 0.5]);
    const orbit = new T.Group(); g.add(orbit);
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;
      add(orbit, new T.OctahedronGeometry(0.10 + (i % 2) * 0.025, 0), i % 2 ? bright : rose,
        [Math.cos(a) * 0.86, Math.sin(a) * 0.82, 0.01], [0, 0, a]);
    }
    g.userData.tick = function (time, excite) {
      gem.rotation.y = Math.sin(time * 0.9) * 0.62 + excite * Math.sin(time * 10) * 0.8;
      orbit.rotation.z = time * 0.32 + excite * time * 2.0;
      halo.rotation.z = Math.sin(time * 0.55) * 0.3;
      const s = 1 + Math.sin(time * 1.7) * 0.035 + excite * 0.15;
      g.scale.set(s, s, s);
    };
    return g;
  };

  /* ── 第二题：如何度过多出的一天 ───────────────────────────── */

  builders.game = function (accent, glow) {
    const g = new T.Group();
    const shell = mat(mix(accent, '#38215e', 0.30), { roughness: 0.28, metalness: 0.40, glow: 0.24 });
    const trim = mat(mix(accent, '#ffffff', 0.24), { roughness: 0.24, metalness: 0.38, glow: 0.30 });
    const dark = mat('#111a33', { roughness: 0.25, metalness: 0.36, glow: 0.08 });
    const screenMat = mat('#06172c', { roughness: 0.16, metalness: 0.25, glow: 0.45, emissive: '#1b7aa3' });
    add(g, roundedBoxGeo(1.80, 0.94, 0.22, 0.22, 0.065), shell);
    add(g, new T.SphereGeometry(0.30, 12, 8), trim, [-0.86, -0.02, -0.01], [0, 0, 0], [0.48, 1.05, 0.62]);
    add(g, new T.SphereGeometry(0.30, 12, 8), trim, [0.86, -0.02, -0.01], [0, 0, 0], [0.48, 1.05, 0.62]);
    add(g, roundedBoxGeo(1.06, 0.60, 0.10, 0.06, 0.02), dark, [0, 0.04, 0.16]);
    const screen = add(g, new T.PlaneGeometry(0.92, 0.45), screenMat, [0, 0.04, 0.205]);
    const screenArt = new T.Group(); screenArt.position.set(0, 0.04, 0.216); g.add(screenArt);
    add(screenArt, new T.PlaneGeometry(0.30, 0.065), glowMat(glow, 0.90), [-0.22, 0.10, 0]);
    add(screenArt, new T.PlaneGeometry(0.18, 0.04), glowMat('#fff4cf', 0.80), [-0.28, -0.02, 0]);
    add(screenArt, new T.PlaneGeometry(0.13, 0.13), glowMat(accent, 0.88), [0.30, 0.08, 0], [0, 0, Math.PI / 4]);
    add(screenArt, new T.PlaneGeometry(0.06, 0.06), glowMat('#ffffff', 0.95), [0.30, 0.08, 0.002], [0, 0, Math.PI / 4]);
    // D-pad and four face buttons are real geometry so the console reads at thumbnail size.
    add(g, new T.BoxGeometry(0.26, 0.085, 0.055), dark, [-0.64, -0.03, 0.225]);
    add(g, new T.BoxGeometry(0.085, 0.26, 0.055), dark, [-0.64, -0.03, 0.225]);
    add(g, new T.CylinderGeometry(0.065, 0.065, 0.065, 10), trim, [-0.90, -0.34, 0.175], [Math.PI / 2, 0, 0]);
    add(g, new T.CylinderGeometry(0.065, 0.065, 0.065, 10), trim, [0.90, -0.34, 0.175], [Math.PI / 2, 0, 0]);
    const buttons = [];
    [['#ff70cc', 0.72, 0.025], ['#6ee7ff', 0.61, -0.09], ['#ffe071', 0.83, -0.09], ['#9cff6b', 0.72, -0.19]].forEach(function (b) {
      const m = add(g, new T.SphereGeometry(0.058, 10, 8), mat(b[0], { roughness: 0.20, metalness: 0.30, glow: 0.55 }), [b[1], b[2], 0.222], [0, 0, 0], [1, 1, 0.48]);
      buttons.push(m);
    });
    add(g, new T.BoxGeometry(0.18, 0.025, 0.04), dark, [0, -0.35, 0.225]);
    g.userData.tick = function (time, excite) {
      g.rotation.z = Math.sin(time * 1.35) * 0.035 + excite * Math.sin(time * 12) * 0.18;
      g.position.y = Math.sin(time * 1.8) * 0.035 + excite * 0.09 * Math.sin(time * 11);
      screen.material.emissiveIntensity = 0.36 + 0.15 * Math.sin(time * 3.1) + excite * 0.55;
      screenArt.scale.setScalar(1 + 0.035 * Math.sin(time * 4.2) + excite * 0.15);
      buttons.forEach(function (m, i) { m.scale.y = 0.48 * (1 + Math.max(0, Math.sin(time * 4.0 + i * 1.9)) * 0.48 * (1 + excite * 2.2)); });
    };
    return g;
  };

  builders.book = function (accent, glow) {
    const g = new T.Group();
    const cover = mat(mix(accent, '#54213a', 0.42), { roughness: 0.44, metalness: 0.24, glow: 0.22 });
    const pagesMat = mat(CREAM, { roughness: 0.75, metalness: 0.02, emissive: '#ffe2bb', glow: 0.22 });
    const lineMat = mat(mix(accent, '#7e4d5b', 0.32), { roughness: 0.55, metalness: 0.05, glow: 0.10 });
    const left = new T.Group(), right = new T.Group();
    left.position.set(-0.04, 0, 0); right.position.set(0.04, 0, 0);
    g.add(left, right);
    const coverGeo = roundedBoxGeo(1.02, 1.18, 0.075, 0.12, 0.025);
    const pageGeo = roundedBoxGeo(0.92, 1.08, 0.055, 0.12, 0.018);
    add(left, coverGeo, cover, [-0.47, 0, -0.10], [0, 0.16, 0]);
    add(right, coverGeo, cover, [0.47, 0, -0.10], [0, -0.16, 0]);
    add(left, pageGeo, pagesMat, [-0.46, 0, 0.015], [0, 0.16, 0]);
    add(right, pageGeo, pagesMat, [0.46, 0, 0.015], [0, -0.16, 0]);
    for (let i = 0; i < 4; i++) {
      add(left, new T.BoxGeometry(0.52 - i % 2 * 0.10, 0.032, 0.018), lineMat, [-0.43 - i * 0.006, 0.26 - i * 0.16, 0.096], [0, 0.16, 0]);
      add(right, new T.BoxGeometry(0.52 - i % 2 * 0.10, 0.032, 0.018), lineMat, [0.43 + i * 0.006, 0.26 - i * 0.16, 0.096], [0, -0.16, 0]);
    }
    add(right, new T.OctahedronGeometry(0.12, 0), mat(accent, { roughness: 0.2, glow: 0.5 }), [0.45, 0.20, 0.12], [0, 0, 0], [1.6, 0.95, 0.35]);
    add(g, new T.CylinderGeometry(0.07, 0.07, 1.18, 8), cover, [0, 0, -0.03]);
    const ribbon = add(g, new T.BoxGeometry(0.11, 0.98, 0.035), mat(glow, { metalness: 0.56, roughness: 0.26, glow: 0.5 }), [0.53, -0.04, 0.11], [0, -0.16, 0]);
    const turning = new T.Group(); turning.position.set(0, 0.055, 0.095); g.add(turning);
    add(turning, new T.BoxGeometry(0.43, 0.92, 0.018), pagesMat, [0.245, 0, 0]);
    g.userData.tick = function (time, excite) {
      const flutter = Math.sin(time * 1.65) * 0.035 + excite * (0.7 + 0.35 * Math.sin(time * 13));
      turning.rotation.y = -0.32 - flutter;
      g.rotation.z = Math.sin(time * 0.8) * 0.055 + excite * Math.sin(time * 10) * 0.12;
      g.position.y = Math.sin(time * 1.5) * 0.035 + excite * 0.06 * Math.abs(Math.sin(time * 11));
      ribbon.rotation.z = Math.sin(time * 1.8) * 0.035;
    };
    return g;
  };

  builders.cycle = function (accent, glow) {
    const g = new T.Group();
    const frameMat = mat(mix(accent, '#e9ffff', 0.18), { roughness: 0.25, metalness: 0.58, glow: 0.34 });
    const tire = mat('#142238', { roughness: 0.56, metalness: 0.16, glow: 0.08 });
    const rim = mat(glow, { roughness: 0.24, metalness: 0.66, glow: 0.45 });
    const chrome = mat('#fff7dc', { roughness: 0.20, metalness: 0.70, glow: 0.22 });
    function wheel(cx, cy) {
      const w = new T.Group(); w.position.set(cx, cy, 0);
      add(w, new T.TorusGeometry(0.43, 0.058, 8, 26), tire);
      add(w, new T.TorusGeometry(0.37, 0.025, 6, 22), rim, [0, 0, 0.02]);
      add(w, new T.SphereGeometry(0.075, 10, 8), chrome, [0, 0, 0.045]);
      for (let i = 0; i < 6; i++) add(w, new T.BoxGeometry(0.018, 0.64, 0.025), chrome, [0, 0, 0], [0, 0, i * Math.PI / 6]);
      g.add(w); return w;
    }
    const rear = wheel(-0.68, -0.25), front = wheel(0.68, -0.25);
    const R = [-0.68, -0.25], B = [0.0, -0.25], S = [-0.17, 0.36], H = [0.40, 0.39], F = [0.68, -0.25];
    tubeBetween(g, R, S, 0.045, frameMat); tubeBetween(g, R, B, 0.052, frameMat);
    tubeBetween(g, B, S, 0.050, frameMat); tubeBetween(g, S, H, 0.052, frameMat);
    tubeBetween(g, B, H, 0.052, frameMat); tubeBetween(g, H, F, 0.05, frameMat);
    tubeBetween(g, S, [-0.22, 0.52], 0.033, chrome);
    tubeBetween(g, H, [0.38, 0.60], 0.033, chrome);
    tubeBetween(g, [0.38, 0.60], [0.55, 0.60], 0.04, chrome);
    tubeBetween(g, [0.38, 0.60], [0.20, 0.60], 0.04, chrome);
    add(g, new T.SphereGeometry(0.12, 10, 8), tire, [-0.22, 0.55, 0], [0, 0, 0], [1.0, 0.45, 0.8]);
    add(g, new T.TorusGeometry(0.12, 0.025, 6, 18), chrome, [B[0], B[1], 0.04]);
    add(g, new T.BoxGeometry(0.21, 0.035, 0.06), chrome, [B[0] + 0.06, B[1] - 0.11, 0.08]);
    add(g, new T.SphereGeometry(0.06, 8, 6), mat(glow, { glow: 0.85, roughness: 0.2, metalness: 0.4 }), [0.48, 0.51, 0.12]);
    g.userData.tick = function (time, excite) {
      const spin = time * (1.35 + excite * 3.2);
      rear.rotation.z = -spin; front.rotation.z = -spin * 1.10;
      g.position.y = Math.sin(time * 1.35) * 0.04 + excite * 0.10 * Math.abs(Math.sin(time * 8));
      g.rotation.z = Math.sin(time * 0.9) * 0.045 + excite * Math.sin(time * 10) * 0.12;
    };
    return g;
  };

  builders.ball = function (accent, glow) {
    const g = new T.Group();
    const hide = mat(mix(accent, '#d74622', 0.38), { roughness: 0.58, metalness: 0.08, glow: 0.18 });
    const seam = mat('#25162d', { roughness: 0.48, metalness: 0.12, glow: 0.04 });
    const ball = new T.Group(); g.add(ball);
    add(ball, new T.SphereGeometry(0.82, 24, 16), hide);
    add(ball, new T.TorusGeometry(0.826, 0.026, 6, 44), seam);
    const v = add(ball, new T.TorusGeometry(0.828, 0.026, 6, 44), seam); v.rotation.y = Math.PI / 2;
    const h = add(ball, new T.TorusGeometry(0.828, 0.026, 6, 44), seam); h.rotation.x = Math.PI / 2;
    [0.62, -0.62].forEach(function (tilt, i) {
      const t = add(ball, new T.TorusGeometry(0.822, 0.022, 5, 40), seam); t.rotation.y = Math.PI / 2 + (i ? tilt : -tilt * 0.55); t.rotation.z = 0.5;
    });
    g.userData.tick = function (time, excite) {
      ball.rotation.y = time * 0.63 + excite * time * 5;
      ball.rotation.z = 0.22 + Math.sin(time * 0.8) * 0.16;
      ball.rotation.x = Math.sin(time * 0.65) * 0.18;
      const s = 1 + Math.sin(time * 1.9) * 0.035 + excite * 0.12 * Math.abs(Math.sin(time * 8));
      g.scale.setScalar(s);
    };
    return g;
  };

  builders.rest = function (accent, glow) {
    const g = new T.Group();
    const moonMat = mat(mix(accent, '#fff3c4', 0.50), { roughness: 0.24, metalness: 0.26, glow: 0.55 });
    const cloudMat = mat('#e7f1ff', { roughness: 0.60, metalness: 0.06, glow: 0.30 });
    const s = new T.Shape(); s.absarc(0, 0, 0.79, 0, TAU, false);
    const hole = new T.Path(); hole.absarc(0.34, 0.03, 0.65, 0, TAU, true); s.holes.push(hole);
    const moon = add(g, extrude(s, 0.22, 0.045, 18), moonMat, [-0.18, 0.27, 0.02], [0, 0, -0.22]);
    const stars = new T.Group(); g.add(stars);
    [[0.29, 0.69, 0.13], [0.40, 0.27, 0.09], [0.18, -0.02, 0.07]].forEach(function (p, i) {
      add(stars, new T.OctahedronGeometry(p[2], 0), mat('#fff5c5', { roughness: 0.2, metalness: 0.25, glow: 0.85 }), [p[0], p[1], 0.14], [0, 0, Math.PI / 4]);
    });
    const cloud = new T.Group(); g.add(cloud);
    [[-0.54, -0.54, 0.27], [-0.20, -0.49, 0.37], [0.19, -0.51, 0.34], [0.52, -0.55, 0.27], [0.03, -0.66, 0.30]].forEach(function (p, i) {
      add(cloud, new T.SphereGeometry(p[2], 14, 10), cloudMat, [p[0], p[1], 0.09], [0, 0, 0], [1.25, 0.78, 0.72]);
    });
    g.userData.tick = function (time, excite) {
      moon.rotation.z = -0.22 + Math.sin(time * 0.72) * 0.07 + excite * Math.sin(time * 10) * 0.14;
      moon.position.y = 0.27 + Math.sin(time * 1.1) * 0.045;
      cloud.position.x = Math.sin(time * 0.55) * 0.085;
      cloud.position.y = Math.sin(time * 1.25) * 0.045 + excite * 0.08 * Math.sin(time * 9);
      cloud.scale.setScalar(1 + excite * 0.10);
      stars.children.forEach(function (m, i) { m.rotation.z = time * (0.6 + i * 0.16); m.scale.setScalar(0.82 + 0.25 * Math.sin(time * 2.3 + i * 1.7)); });
    };
    return g;
  };

  /* ── 第三题：陪你过圣诞的奇怪伙伴 ─────────────────────────── */

  builders.cat = function (accent, glow) {
    const g = new T.Group();
    const fur = mat(accent, { roughness: 0.56, metalness: 0.06, glow: 0.16 });
    const darker = mat(shade(accent, 0.58), { roughness: 0.56, metalness: 0.06, glow: 0.10 });
    const cream = mat(mix(accent, '#fff8ef', 0.76), { roughness: 0.67, metalness: 0.03, glow: 0.17 });
    const ink = mat('#121e35', { roughness: 0.24, metalness: 0.10, glow: 0.04 });
    const body = add(g, new T.SphereGeometry(0.62, 18, 14), fur, [0, -0.49, 0], [0, 0, 0], [0.75, 0.99, 0.61]);
    add(g, new T.SphereGeometry(0.48, 16, 12), cream, [0, -0.53, 0.26], [0, 0, 0], [0.72, 0.94, 0.32]);
    add(g, new T.SphereGeometry(0.20, 12, 8), cream, [-0.24, -0.99, 0.18], [0, 0, -0.12], [1.04, 0.48, 0.72]);
    add(g, new T.SphereGeometry(0.20, 12, 8), cream, [0.24, -0.99, 0.18], [0, 0, 0.12], [1.04, 0.48, 0.72]);
    const head = new T.Group(); head.position.set(0, 0.27, 0.06); g.add(head);
    add(head, new T.SphereGeometry(0.53, 20, 14), fur, [0, 0, 0], [0, 0, 0], [1.04, 0.96, 0.87]);
    const ears = [];
    [-1, 1].forEach(function (s) {
      const ear = new T.Group(); ear.position.set(s * 0.32, 0.45, 0);
      ear.rotation.z = -s * 0.16;
      add(ear, new T.ConeGeometry(0.24, 0.46, 3), fur, [0, 0.14, 0], [0, 0, 0], [1, 1, 0.62]);
      add(ear, new T.ConeGeometry(0.125, 0.25, 3), mat(mix(accent, '#ff8ab7', 0.58), { roughness: 0.5, metalness: 0.03, glow: 0.20 }), [0, 0.11, 0.075], [0, 0, 0], [1, 1, 0.50]);
      head.add(ear); ears.push(ear);
    });
    const eyes = [];
    [-1, 1].forEach(function (s) {
      const eye = add(head, new T.SphereGeometry(0.10, 12, 10), ink, [s * 0.205, 0.095, 0.445], [0, 0, 0], [0.86, 1.16, 0.55]);
      add(head, new T.SphereGeometry(0.028, 7, 6), glowMat('#ffffff'), [s * 0.18, 0.14, 0.497]);
      eyes.push(eye);
      add(head, new T.SphereGeometry(0.097, 12, 8), cream, [s * 0.092, -0.105, 0.455], [0, 0, 0], [1, 0.87, 0.52]);
      tubeBetween(head, [s * 0.18, -0.14, 0.505], [s * 0.60, -0.08, 0.51], 0.011, cream);
      tubeBetween(head, [s * 0.18, -0.115, 0.505], [s * 0.54, -0.20, 0.49], 0.011, cream);
    });
    add(head, new T.ConeGeometry(0.065, 0.095, 4), mat('#7a3754', { roughness: 0.42, metalness: 0.08, glow: 0.04 }), [0, -0.072, 0.535], [Math.PI / 2, 0, 0]);
    const tailPivot = new T.Group(); tailPivot.position.set(0.32, -0.69, 0); g.add(tailPivot);
    const tailCurve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0.26, 0.05, 0), new T.Vector3(0.55, 0.30, 0.03), new T.Vector3(0.66, 0.64, 0.04), new T.Vector3(0.44, 0.80, 0.04)]);
    add(tailPivot, new T.TubeGeometry(tailCurve, 20, 0.08, 7, false), darker);
    add(tailPivot, new T.SphereGeometry(0.085, 10, 8), fur, [0.44, 0.80, 0.04]);
    g.userData.tick = function (time, excite) {
      tailPivot.rotation.y = Math.sin(time * 2.2) * (0.31 + excite * 0.45) + excite * Math.sin(time * 14) * 0.18;
      tailPivot.rotation.z = Math.sin(time * 1.3) * 0.08;
      head.rotation.z = Math.sin(time * 1.25) * 0.048 + excite * Math.sin(time * 11) * 0.15;
      head.rotation.x = Math.sin(time * 0.9) * 0.035;
      ears[0].rotation.z = 0.16 + Math.sin(time * 2.4) * 0.055 + excite * Math.sin(time * 16) * 0.15;
      ears[1].rotation.z = -0.16 - Math.sin(time * 2.4 + 0.4) * 0.055 - excite * Math.sin(time * 16 + 0.3) * 0.15;
      const blink = (Math.sin(time * 1.8 + 0.5) > 0.985) ? 0.15 : 1;
      eyes[0].scale.y = 1.16 * blink; eyes[1].scale.y = 1.16 * blink;
      body.position.y = -0.49 + Math.sin(time * 1.65) * 0.025 + excite * 0.08 * Math.abs(Math.sin(time * 10));
      g.position.y = Math.sin(time * 1.65 + 0.2) * 0.035 + excite * 0.08 * Math.abs(Math.sin(time * 10));
    };
    return g;
  };

  builders.penguin = function (accent, glow) {
    const g = new T.Group();
    const dark = mat('#132744', { roughness: 0.48, metalness: 0.14, glow: 0.16 });
    const belly = mat('#f0f9ff', { roughness: 0.68, metalness: 0.02, glow: 0.20 });
    const orange = mat('#ffb85a', { roughness: 0.36, metalness: 0.26, glow: 0.40 });
    const accentMat = mat(accent, { roughness: 0.35, metalness: 0.34, glow: 0.42 });
    add(g, new T.SphereGeometry(0.62, 18, 14), dark, [0, -0.10, 0], [0, 0, 0], [0.86, 1.22, 0.74]);
    add(g, new T.SphereGeometry(0.53, 16, 12), belly, [0, -0.17, 0.30], [0, 0, 0], [0.76, 1.02, 0.37]);
    [-1, 1].forEach(function (s) {
      add(g, new T.SphereGeometry(0.275, 14, 10), belly, [s * 0.145, 0.32, 0.35], [0, 0, 0], [0.86, 1.02, 0.48]);
      add(g, new T.SphereGeometry(0.062, 10, 8), mat('#101a31', { roughness: 0.16, metalness: 0.15, glow: 0.04 }), [s * 0.185, 0.416, 0.535], [0, 0, 0], [1, 1.17, 0.55]);
      add(g, new T.SphereGeometry(0.024, 6, 5), glowMat('#ffffff'), [s * 0.172, 0.444, 0.566]);
      add(g, new T.SphereGeometry(0.19, 12, 8), orange, [s * 0.25, -0.79, 0.20], [0, 0.1 * s, 0], [1.13, 0.37, 0.78]);
    });
    const beak = add(g, new T.ConeGeometry(0.135, 0.30, 5), orange, [0, 0.285, 0.585], [Math.PI / 2, 0, 0], [1, 0.95, 1]);
    const wingL = new T.Group(), wingR = new T.Group();
    wingL.position.set(-0.49, 0.08, 0); wingR.position.set(0.49, 0.08, 0);
    add(wingL, new T.SphereGeometry(0.38, 12, 9), dark, [-0.035, -0.22, 0], [0, 0, 0.14], [0.25, 0.94, 0.45]);
    add(wingR, new T.SphereGeometry(0.38, 12, 9), dark, [0.035, -0.22, 0], [0, 0, -0.14], [0.25, 0.94, 0.45]);
    g.add(wingL, wingR);
    const scarf = add(g, new T.TorusGeometry(0.445, 0.068, 8, 28), accentMat, [0, 0.075, 0], [Math.PI / 2, 0, 0]);
    add(g, new T.BoxGeometry(0.17, 0.47, 0.085), accentMat, [0.25, -0.11, 0.46], [0.05, 0, -0.12]);
    add(g, new T.OctahedronGeometry(0.07, 0), mat(glow, { glow: 0.7, roughness: 0.2, metalness: 0.4 }), [0, -0.10, 0.55]);
    g.userData.tick = function (time, excite) {
      const flap = Math.sin(time * 2.7) * 0.22 + excite * 0.85 * Math.sin(time * 14);
      wingL.rotation.z = -0.20 - flap; wingR.rotation.z = 0.20 + flap;
      g.rotation.z = Math.sin(time * 2.05) * 0.05 + excite * 0.11 * Math.sin(time * 13);
      g.rotation.y = Math.sin(time * 0.9) * 0.11;
      g.position.y = Math.abs(Math.sin(time * 1.7)) * 0.07 + excite * 0.10 * Math.abs(Math.sin(time * 11));
      scarf.rotation.z = Math.sin(time * 1.4) * 0.035;
      beak.rotation.z = Math.sin(time * 1.4) * 0.035;
    };
    return g;
  };

  builders.fish = function (accent, glow) {
    const g = new T.Group();
    const bodyMat = mat(mix(accent, '#69e8d4', 0.30), { roughness: 0.28, metalness: 0.46, glow: 0.34 });
    const finMat = mat(mix(accent, glow, 0.52), { roughness: 0.26, metalness: 0.34, glow: 0.46, side: T.DoubleSide });
    const pale = mat(mix(accent, '#f1fff3', 0.68), { roughness: 0.36, metalness: 0.26, glow: 0.34 });
    const ink = mat('#102038', { roughness: 0.18, metalness: 0.18, glow: 0.04 });
    add(g, new T.SphereGeometry(0.62, 22, 15), bodyMat, [0.10, 0, 0], [0, 0, 0], [1.35, 0.68, 0.48]);
    add(g, new T.SphereGeometry(0.53, 18, 12), pale, [0.10, -0.16, 0.075], [0, 0, 0], [1.12, 0.45, 0.44]);
    add(g, new T.SphereGeometry(0.135, 14, 10), pale, [0.64, 0.135, 0.225], [0, 0, 0], [1, 1, 0.55]);
    add(g, new T.SphereGeometry(0.072, 10, 8), ink, [0.68, 0.135, 0.301], [0, 0, 0], [1, 1, 0.50]);
    add(g, new T.SphereGeometry(0.026, 6, 5), glowMat('#ffffff'), [0.653, 0.156, 0.334]);
    for (let i = 0; i < 3; i++) add(g, new T.SphereGeometry(0.044 - i * 0.005, 8, 6), pale, [0.31 + i * 0.12, 0.02 + i * 0.04, 0.285 - i * 0.01], [0, 0, 0], [1, 1, 0.3]);
    // Forked tail, hinged at the peduncle so it really wags.
    const tailShape = new T.Shape();
    tailShape.moveTo(0, 0.19);
    tailShape.bezierCurveTo(-0.25, 0.44, -0.58, 0.62, -0.88, 0.66);
    tailShape.bezierCurveTo(-0.81, 0.35, -0.72, 0.12, -0.67, 0.00);
    tailShape.bezierCurveTo(-0.72, -0.12, -0.81, -0.35, -0.88, -0.66);
    tailShape.bezierCurveTo(-0.58, -0.62, -0.25, -0.44, 0, -0.19);
    tailShape.closePath();
    const tail = new T.Group(); tail.position.set(-0.67, 0, -0.025); g.add(tail);
    add(tail, new T.ExtrudeGeometry(tailShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 12 }), finMat, [0, 0, -0.06]);
    for (let i = 0; i < 3; i++) add(tail, new T.BoxGeometry(0.45, 0.024, 0.018), pale, [-0.28 - i * 0.08, (i - 1) * 0.17, 0.07], [0, 0, (1 - i) * 0.32]);
    // Oversized wing-like pectoral fins are the signature of a flying fish.
    const wingShape = new T.Shape();
    wingShape.moveTo(0, 0.03);
    wingShape.bezierCurveTo(0.28, 0.52, 0.78, 0.76, 1.10, 0.61);
    wingShape.bezierCurveTo(0.95, 0.29, 0.64, 0.02, 0.29, -0.09);
    wingShape.bezierCurveTo(0.13, -0.12, 0.04, -0.05, 0, 0.03);
    const wingGeo = new T.ExtrudeGeometry(wingShape, { depth: 0.065, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 1, curveSegments: 12 });
    const wingR = new T.Group(), wingL = new T.Group();
    wingR.position.set(0.19, 0.11, 0.075); wingL.position.set(-0.19, 0.11, 0.075);
    add(wingR, wingGeo, finMat, [0, 0, 0], [0, 0, 0]);
    add(wingL, wingGeo, finMat, [0, 0, 0], [0, 0, 0], [-1, 1, 1]);
    for (let i = 0; i < 3; i++) {
      add(wingR, new T.BoxGeometry(0.44, 0.016, 0.013), pale, [0.37 + i * 0.045, 0.21 + i * 0.07, 0.073], [0, 0, 0.56 - i * 0.04]);
      add(wingL, new T.BoxGeometry(0.44, 0.016, 0.013), pale, [-0.37 - i * 0.045, 0.21 + i * 0.07, 0.073], [0, 0, -0.56 + i * 0.04]);
    }
    g.add(wingR, wingL);
    const dorsal = new T.Group(); dorsal.position.set(0.05, 0.29, -0.03); g.add(dorsal);
    add(dorsal, new T.ConeGeometry(0.24, 0.48, 4), finMat, [0, 0.16, 0], [0, 0, -0.24], [1, 1, 0.38]);
    add(g, new T.ConeGeometry(0.14, 0.38, 4), finMat, [-0.03, -0.25, 0.02], [0, 0, 2.75], [1, 1, 0.45]);
    const bubbles = new T.Group(); g.add(bubbles);
    [[0.96, 0.34, 0.02, 0.055], [1.10, 0.53, -0.02, 0.04], [0.86, 0.60, 0.03, 0.032]].forEach(function (p, i) {
      add(bubbles, new T.SphereGeometry(p[3], 10, 8), glowMat('#bafff2', 0.55), [p[0], p[1], p[2]]);
      bubbles.children[i].userData.baseY = p[1];
    });
    g.userData.tick = function (time, excite) {
      const stroke = Math.sin(time * 3.0);
      tail.rotation.z = stroke * (0.25 + excite * 0.42) + excite * Math.sin(time * 15) * 0.26;
      tail.rotation.y = Math.sin(time * 2.3) * 0.16;
      wingR.rotation.z = 0.15 + stroke * (0.19 + excite * 0.28) + excite * 0.35 * Math.sin(time * 13);
      wingL.rotation.z = -0.15 - stroke * (0.19 + excite * 0.28) - excite * 0.35 * Math.sin(time * 13);
      dorsal.rotation.z = -0.08 + stroke * 0.10;
      g.rotation.z = Math.sin(time * 0.84) * 0.075 + excite * 0.22 * Math.sin(time * 9);
      g.rotation.y = Math.sin(time * 0.62) * 0.11;
      g.position.y = Math.sin(time * 2.05) * 0.055 + excite * 0.13 * Math.abs(Math.sin(time * 9));
      bubbles.children.forEach(function (m, i) {
        const p = (time * (0.22 + i * 0.04) + i * 0.23) % 1;
        m.position.y = m.userData.baseY + p * 0.28; m.position.x = [0.96, 1.10, 0.86][i] + Math.sin(time * 1.1 + i) * 0.035;
        m.scale.setScalar((0.72 + 0.4 * Math.sin(time * 2 + i)) * (1 - p * 0.40) * (1 + excite * 0.5));
      });
    };
    g.userData.tail = tail; g.userData.wings = [wingL, wingR];
    return g;
  };

  builders.robot = function (accent, glow) {
    const g = new T.Group();
    const shell = mat(mix(accent, '#c5baff', 0.28), { roughness: 0.30, metalness: 0.48, glow: 0.26 });
    const pale = mat(mix(accent, '#ffffff', 0.65), { roughness: 0.32, metalness: 0.34, glow: 0.32 });
    const dark = mat('#131b36', { roughness: 0.24, metalness: 0.36, glow: 0.08 });
    const lit = mat(glow, { roughness: 0.18, metalness: 0.28, glow: 0.95 });
    add(g, roundedBoxGeo(0.76, 0.70, 0.19, 0.46, 0.06), shell, [0, -0.37, 0]);
    add(g, roundedBoxGeo(0.99, 0.62, 0.20, 0.55, 0.07), pale, [0, 0.24, 0.02]);
    add(g, roundedBoxGeo(0.72, 0.36, 0.11, 0.045, 0.02), dark, [0, 0.25, 0.315]);
    const eyes = [-1, 1].map(function (s) { return add(g, new T.SphereGeometry(0.072, 10, 8), lit, [s * 0.185, 0.28, 0.35], [0, 0, 0], [1.08, 0.84, 0.42]); });
    for (let i = 0; i < 4; i++) add(g, new T.BoxGeometry(0.045, 0.068, 0.04), lit, [-0.11 + i * 0.074, 0.125, 0.346], [0, 0, 0], [1, 1, 0.55]);
    add(g, new T.CylinderGeometry(0.105, 0.105, 0.14, 12), mat(GOLD, { metalness: 0.72, roughness: 0.22, glow: 0.25 }), [-0.52, 0.24, 0], [0, 0, Math.PI / 2]);
    add(g, new T.CylinderGeometry(0.105, 0.105, 0.14, 12), mat(GOLD, { metalness: 0.72, roughness: 0.22, glow: 0.25 }), [0.52, 0.24, 0], [0, 0, Math.PI / 2]);
    const antenna = new T.Group(); antenna.position.set(0, 0.55, 0); g.add(antenna);
    add(antenna, new T.CylinderGeometry(0.027, 0.027, 0.30, 6), pale, [0, 0.14, 0]);
    const bulb = add(antenna, new T.SphereGeometry(0.095, 12, 9), lit, [0, 0.32, 0]);
    const arms = [];
    [-1, 1].forEach(function (s) {
      const arm = new T.Group(); arm.position.set(s * 0.48, -0.10, 0); g.add(arm);
      add(arm, new T.SphereGeometry(0.35, 12, 9), shell, [0, -0.22, 0], [0, 0, 0], [0.34, 0.82, 0.42]);
      add(arm, new T.SphereGeometry(0.16, 10, 8), pale, [0, -0.48, 0.02]);
      arms.push(arm);
    });
    add(g, new T.OctahedronGeometry(0.105, 0), lit, [0, -0.33, 0.29], [0, 0, 0], [1, 1, 0.44]);
    add(g, new T.TorusGeometry(0.25, 0.037, 7, 24), mat(GOLD, { metalness: 0.7, roughness: 0.22, glow: 0.30 }), [0, 0.59, 0]);
    g.userData.tick = function (time, excite) {
      const wave = Math.sin(time * 2.3) * 0.22 + excite * 0.85 * Math.sin(time * 14);
      arms[0].rotation.z = 0.20 + wave; arms[1].rotation.z = -0.20 - wave;
      antenna.rotation.z = Math.sin(time * 1.8) * 0.16 + excite * Math.sin(time * 16) * 0.35;
      const blink = Math.sin(time * 2.7 + 0.2) > 0.93 ? 0.16 : 1;
      eyes.forEach(function (m) { m.scale.y = 0.84 * blink; });
      g.position.y = Math.sin(time * 1.6) * 0.05 + excite * 0.09 * Math.sin(time * 11);
      g.rotation.z = Math.sin(time * 0.95) * 0.045 + excite * 0.10 * Math.sin(time * 12);
      bulb.scale.setScalar(1 + 0.18 * Math.sin(time * 4.2) + excite * 0.25);
      lit.emissiveIntensity = 0.90 + 0.20 * Math.sin(time * 4);
    };
    return g;
  };

  builders.bear = function (accent, glow) {
    const g = new T.Group();
    const fur = mat(mix(accent, '#d99563', 0.30), { roughness: 0.66, metalness: 0.04, glow: 0.15 });
    const darker = mat(shade(mix(accent, '#ca8f65', 0.30), 0.68), { roughness: 0.64, metalness: 0.04, glow: 0.08 });
    const cream = mat(mix(accent, '#fff0d7', 0.78), { roughness: 0.70, metalness: 0.03, glow: 0.16 });
    const ink = mat('#30202a', { roughness: 0.34, metalness: 0.08, glow: 0.03 });
    const body = add(g, new T.SphereGeometry(0.60, 18, 14), fur, [0, -0.50, 0], [0, 0, 0], [0.92, 0.98, 0.68]);
    add(g, new T.SphereGeometry(0.43, 16, 12), cream, [0, -0.50, 0.27], [0, 0, 0], [0.72, 0.92, 0.36]);
    add(g, new T.SphereGeometry(0.40, 14, 10), darker, [-0.59, -0.33, 0], [0, 0, 0.35], [0.50, 1.25, 0.52]);
    add(g, new T.SphereGeometry(0.40, 14, 10), darker, [0.59, -0.33, 0], [0, 0, -0.35], [0.50, 1.25, 0.52]);
    const head = new T.Group(); head.position.set(0, 0.26, 0.05); g.add(head);
    add(head, new T.SphereGeometry(0.55, 20, 14), fur, [0, 0, 0], [0, 0, 0], [1.02, 0.95, 0.90]);
    const ears = [];
    [-1, 1].forEach(function (s) {
      const ear = new T.Group(); ear.position.set(s * 0.39, 0.36, -0.03); ear.rotation.z = -s * 0.24;
      add(ear, new T.SphereGeometry(0.205, 14, 10), fur, [0, 0.07, 0], [0, 0, 0], [1, 1, 0.69]);
      add(ear, new T.SphereGeometry(0.115, 12, 8), cream, [0, 0.07, 0.10], [0, 0, 0], [1, 1, 0.57]);
      head.add(ear); ears.push(ear);
    });
    [-1, 1].forEach(function (s) {
      add(head, new T.SphereGeometry(0.075, 10, 8), ink, [s * 0.21, 0.095, 0.475], [0, 0, 0], [0.93, 1.08, 0.54]);
      add(head, new T.SphereGeometry(0.025, 6, 5), glowMat('#fff5dd'), [s * 0.193, 0.124, 0.513]);
    });
    add(head, new T.SphereGeometry(0.30, 16, 12), cream, [0, -0.11, 0.415], [0, 0, 0], [1.16, 0.82, 0.56]);
    add(head, new T.SphereGeometry(0.105, 12, 9), ink, [0, -0.035, 0.61], [0, 0, 0], [1.15, 0.76, 0.65]);
    add(head, new T.BoxGeometry(0.11, 0.022, 0.02), ink, [0, -0.16, 0.605]);
    tubeBetween(head, [0, -0.16, 0.605], [0, -0.205, 0.592], 0.025, ink);
    const scarf = add(g, new T.TorusGeometry(0.42, 0.075, 8, 28), mat(glow, { metalness: 0.32, roughness: 0.42, glow: 0.45 }), [0, -0.035, 0.015], [Math.PI / 2, 0, 0]);
    add(g, new T.BoxGeometry(0.19, 0.44, 0.09), mat(glow, { metalness: 0.32, roughness: 0.42, glow: 0.45 }), [0.21, -0.25, 0.43], [0, 0, -0.12]);
    g.userData.tick = function (time, excite) {
      ears[0].rotation.z = 0.24 + Math.sin(time * 2.6) * 0.06 + excite * Math.sin(time * 15) * 0.15;
      ears[1].rotation.z = -0.24 - Math.sin(time * 2.6 + 0.3) * 0.06 - excite * Math.sin(time * 15 + 0.2) * 0.15;
      head.rotation.z = Math.sin(time * 1.15) * 0.055 + excite * 0.15 * Math.sin(time * 11);
      head.rotation.x = Math.sin(time * 0.85) * 0.035;
      body.position.y = -0.50 + Math.sin(time * 1.7) * 0.03 + excite * 0.08 * Math.abs(Math.sin(time * 10));
      g.rotation.z = Math.sin(time * 1.1) * 0.035 + excite * 0.08 * Math.sin(time * 12);
      scarf.rotation.z = Math.sin(time * 1.6) * 0.03;
    };
    return g;
  };

  /* ── 第四题：送给明年的礼物 ───────────────────────────────── */

  builders.savings = function (accent, glow) {
    const g = new T.Group();
    const gold = mat(mix(accent, GOLD, 0.50), { roughness: 0.18, metalness: 0.84, glow: 0.30 });
    const bright = mat('#fff1a6', { roughness: 0.16, metalness: 0.74, glow: 0.58 });
    const stack = new T.Group(); g.add(stack);
    for (let i = 0; i < 4; i++) {
      const coin = add(stack, new T.CylinderGeometry(0.61 - i * 0.012, 0.63 - i * 0.012, 0.16, 26, 1), i % 2 ? bright : gold,
        [i % 2 ? -0.055 : 0.02, -0.48 + i * 0.178, i % 2 ? 0.025 : -0.02], [0, i * 0.31, i % 2 ? 0.025 : -0.02]);
      add(coin, new T.TorusGeometry(0.55 - i * 0.012, 0.022, 5, 30), mat('#fff6c6', { roughness: 0.2, metalness: 0.65, glow: 0.55 }), [0, 0.086, 0], [Math.PI / 2, 0, 0]);
    }
    const top = new T.Group(); top.position.set(0.03, 0.15, 0); g.add(top);
    add(top, new T.CylinderGeometry(0.60, 0.62, 0.16, 28, 1), bright, [0, 0, 0], [0, 0, 0.05]);
    add(top, new T.TorusGeometry(0.54, 0.024, 5, 32), gold, [0, 0.084, 0], [Math.PI / 2, 0, 0]);
    add(top, starGeo(5, 0.28, 0.12, 0.055, 0.018), mat('#fff8d2', { glow: 0.8, metalness: 0.55, roughness: 0.16 }), [0, 0.108, 0], [-Math.PI / 2, 0, 0]);
    const sparkles = new T.Group(); g.add(sparkles);
    [[-0.74, 0.56, 0.04, 0.085], [0.74, 0.42, 0.0, 0.065], [0.73, -0.44, 0.06, 0.055]].forEach(function (p, i) {
      add(sparkles, new T.OctahedronGeometry(p[3], 0), bright, [p[0], p[1], p[2]], [0, 0, Math.PI / 4]);
    });
    g.userData.tick = function (time, excite) {
      top.rotation.y = time * 1.1 + excite * time * 4.5;
      top.rotation.z = 0.06 + Math.sin(time * 1.3) * 0.045 + excite * 0.16 * Math.sin(time * 11);
      stack.rotation.y = Math.sin(time * 0.65) * 0.22 + excite * 0.18 * Math.sin(time * 9);
      g.position.y = Math.sin(time * 1.45) * 0.035 + excite * 0.11 * Math.abs(Math.sin(time * 10));
      sparkles.children.forEach(function (m, i) { m.rotation.z = time * (0.9 + i * 0.1); m.scale.setScalar(0.86 + 0.24 * Math.sin(time * 2.4 + i * 1.6)); });
    };
    return g;
  };

  builders.travel = function (accent, glow) {
    const g = new T.Group();
    const shell = mat(mix(accent, '#4dbce9', 0.24), { roughness: 0.34, metalness: 0.38, glow: 0.26 });
    const band = mat(mix(accent, '#fff5df', 0.70), { roughness: 0.46, metalness: 0.19, glow: 0.28 });
    const gold = mat(GOLD, { roughness: 0.22, metalness: 0.72, glow: 0.32 });
    const dark = mat('#1c2e4c', { roughness: 0.40, metalness: 0.38, glow: 0.08 });
    add(g, roundedBoxGeo(1.52, 1.08, 0.19, 0.46, 0.06), shell);
    add(g, new T.BoxGeometry(0.105, 0.98, 0.032), band, [-0.40, 0, 0.268]);
    add(g, new T.BoxGeometry(0.105, 0.98, 0.032), band, [0.40, 0, 0.268]);
    add(g, new T.BoxGeometry(1.30, 0.085, 0.036), band, [0, 0.20, 0.270]);
    [-1, 1].forEach(function (s) {
      add(g, new T.SphereGeometry(0.145, 10, 8), mat(mix(accent, '#123a65', 0.35), { glow: 0.14 }), [s * 0.64, -0.42, 0.15], [0, 0, 0], [1, 1, 0.7]);
      add(g, new T.CylinderGeometry(0.11, 0.11, 0.13, 12), dark, [s * 0.49, -0.58, 0.17], [Math.PI / 2, 0, 0]);
    });
    add(g, new T.TorusGeometry(0.29, 0.065, 8, 20, Math.PI), gold, [0, 0.56, 0.0], [0, 0, 0]);
    add(g, new T.CylinderGeometry(0.075, 0.075, 0.13, 9), dark, [-0.32, 0.57, 0], [0, 0, Math.PI / 2]);
    add(g, new T.CylinderGeometry(0.075, 0.075, 0.13, 9), dark, [0.32, 0.57, 0], [0, 0, Math.PI / 2]);
    // little travel stickers make the suitcase unmistakable
    add(g, new T.CylinderGeometry(0.16, 0.16, 0.024, 18), mat('#ffe071', { roughness: 0.4, metalness: 0.27, glow: 0.35 }), [-0.14, -0.27, 0.284], [Math.PI / 2, 0, 0]);
    add(g, starGeo(4, 0.11, 0.045, 0.026, 0.01), mat('#ff8bd8', { glow: 0.50, roughness: 0.25, metalness: 0.25 }), [-0.14, -0.27, 0.304], [0, 0, 0.2]);
    add(g, roundedBoxGeo(0.26, 0.15, 0.03, 0.022, 0.01), mat('#fff4d6', { roughness: 0.4, metalness: 0.15, glow: 0.25 }), [0.19, -0.28, 0.285], [0, 0, 0.18]);
    const tagPivot = new T.Group(); tagPivot.position.set(0.71, 0.08, 0.11); g.add(tagPivot);
    tubeBetween(tagPivot, [0, 0.06, 0], [0.17, -0.21, 0], 0.018, gold);
    add(tagPivot, roundedBoxGeo(0.22, 0.30, 0.045, 0.04, 0.015), mat('#ffbb7b', { roughness: 0.45, metalness: 0.22, glow: 0.34 }), [0.19, -0.32, 0.01], [0, 0, -0.35]);
    const footWheels = [];
    [-1, 1].forEach(function (s) {
      const w = add(g, new T.SphereGeometry(0.11, 10, 8), dark, [s * 0.48, -0.57, 0.0], [0, 0, 0], [1, 1, 1.2]);
      footWheels.push(w);
    });
    g.userData.tick = function (time, excite) {
      g.rotation.z = Math.sin(time * 1.05) * 0.075 + excite * Math.sin(time * 12) * 0.20;
      g.rotation.y = Math.sin(time * 0.72) * 0.13;
      g.position.y = Math.sin(time * 1.5) * 0.045 + excite * 0.12 * Math.abs(Math.sin(time * 10));
      tagPivot.rotation.z = Math.sin(time * 2.1) * 0.15 + excite * 0.65 * Math.sin(time * 13);
      footWheels[0].rotation.x = footWheels[1].rotation.x = Math.sin(time * 1.4) * 0.5;
    };
    return g;
  };

  builders.chance = function (accent, glow) {
    const g = new T.Group();
    const gold = mat(mix(accent, GOLD, 0.46), { roughness: 0.18, metalness: 0.80, glow: 0.35 });
    const bright = mat('#fff4b5', { roughness: 0.18, metalness: 0.63, glow: 0.72 });
    const key = new T.Group(); g.add(key);
    add(key, starGeo(5, 0.48, 0.22, 0.18, 0.055), gold, [0, 0.54, 0]);
    add(key, new T.OctahedronGeometry(0.13, 0), bright, [0, 0.54, 0.15], [0, 0, 0], [1, 1.12, 0.45]);
    tubeBetween(key, [0, 0.34, 0], [0, -0.82, 0], 0.078, gold, 0.086);
    add(key, new T.BoxGeometry(0.34, 0.15, 0.16), gold, [0.20, -0.63, 0]);
    add(key, new T.BoxGeometry(0.28, 0.14, 0.16), gold, [0.17, -0.42, 0]);
    add(key, new T.BoxGeometry(0.24, 0.14, 0.16), gold, [0.15, -0.22, 0]);
    add(key, new T.BoxGeometry(0.16, 0.05, 0.18), bright, [-0.02, 0.06, 0]);
    const orbit = add(g, new T.TorusGeometry(0.81, 0.023, 5, 40), glowMat(mix(glow, '#ffffff', 0.25), 0.66), [0, -0.02, 0]);
    const sparks = new T.Group(); g.add(sparks);
    [[-0.82, 0.68, 0.1, 0.075], [0.86, 0.22, 0.12, 0.06], [-0.65, -0.58, 0.09, 0.05]].forEach(function (p) {
      add(sparks, new T.OctahedronGeometry(p[3], 0), bright, [p[0], p[1], p[2]], [0, 0, Math.PI / 4]);
    });
    g.userData.tick = function (time, excite) {
      key.rotation.y = Math.sin(time * 1.15) * 0.65 + excite * time * 4.5;
      key.rotation.z = -0.13 + Math.sin(time * 0.85) * 0.10 + excite * 0.28 * Math.sin(time * 11);
      orbit.rotation.x = Math.sin(time * 0.6) * 0.55 + 0.48;
      orbit.rotation.y = Math.cos(time * 0.5) * 0.42;
      sparks.children.forEach(function (m, i) { m.rotation.z = time * (0.7 + i * 0.14); m.scale.setScalar(0.85 + 0.25 * Math.sin(time * 2.3 + i)); });
      g.position.y = Math.sin(time * 1.5) * 0.035 + excite * 0.09 * Math.abs(Math.sin(time * 10));
    };
    return g;
  };

  builders.health = function (accent, glow) {
    const g = new T.Group();
    const red = mat(mix(accent, '#ef355a', 0.30), { roughness: 0.22, metalness: 0.36, glow: 0.60 });
    const light = mat(mix(accent, '#fff5f3', 0.62), { roughness: 0.24, metalness: 0.26, glow: 0.76 });
    const heart = new T.Group(); g.add(heart);
    add(heart, heartGeo(0.34, 0.085), red, [0, 0, 0], [0, 0, 0], [0.66, 0.68, 1]);
    add(heart, new T.SphereGeometry(0.17, 12, 8), light, [-0.25, 0.27, 0.16], [0, 0, -0.52], [1.25, 0.42, 0.22]);
    add(heart, new T.BoxGeometry(0.06, 0.39, 0.045), light, [-0.08, 0.0, 0.185]);
    add(heart, new T.BoxGeometry(0.39, 0.06, 0.045), light, [-0.08, 0.0, 0.185]);
    const ring = add(g, new T.TorusGeometry(0.88, 0.028, 6, 48), glowMat(mix(glow, '#ffffff', 0.25), 0.60), [0, 0, -0.12]);
    const ring2 = add(g, new T.TorusGeometry(0.76, 0.022, 6, 40), glowMat(mix(accent, '#ffd0c0', 0.40), 0.55), [0, 0, -0.10]);
    g.userData.tick = function (time, excite) {
      const beat = Math.pow(Math.max(0, Math.sin(time * 2.8)), 2);
      const s = 1 + beat * 0.085 + excite * (0.16 + 0.11 * Math.sin(time * 13));
      heart.scale.set(s, s, s);
      heart.rotation.z = Math.sin(time * 0.8) * 0.055;
      ring.rotation.x = 0.72 + Math.sin(time * 0.8) * 0.35; ring.rotation.y = time * 0.22;
      ring2.rotation.x = 1.15 + Math.cos(time * 0.66) * 0.32; ring2.rotation.y = -time * 0.18;
      ring.scale.setScalar(1 + beat * 0.10 + excite * 0.22);
      red.emissiveIntensity = 0.48 + beat * 0.38 + excite * 0.4;
    };
    return g;
  };

  builders.bond = function (accent, glow) {
    const g = new T.Group();
    const rose = mat(mix(accent, '#ff9dd0', 0.35), { roughness: 0.19, metalness: 0.62, glow: 0.42 });
    const gold = mat(mix(GOLD, '#ffd1a1', 0.36), { roughness: 0.16, metalness: 0.82, glow: 0.34 });
    const bright = mat('#fff4d1', { roughness: 0.2, metalness: 0.54, glow: 0.70 });
    const left = new T.Group(), right = new T.Group(); g.add(left, right);
    add(left, new T.TorusGeometry(0.48, 0.082, 10, 30), gold, [-0.22, 0, 0], [0, 0.38, -0.12]);
    add(right, new T.TorusGeometry(0.48, 0.082, 10, 30), rose, [0.22, 0, 0.06], [0, -0.38, 0.12]);
    add(g, heartGeo(0.16, 0.045), bright, [0, 0.54, 0.14], [0, 0, 0], [0.145, 0.145, 1]);
    const dots = new T.Group(); g.add(dots);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + 0.3;
      add(dots, new T.SphereGeometry(0.048, 8, 6), i % 2 ? rose : bright, [Math.cos(a) * 0.85, Math.sin(a) * 0.82, -0.02]);
    }
    g.userData.tick = function (time, excite) {
      left.rotation.y = 0.38 + Math.sin(time * 1.25) * 0.26 + excite * Math.sin(time * 12) * 0.45;
      right.rotation.y = -0.38 - Math.sin(time * 1.25 + 0.35) * 0.26 - excite * Math.sin(time * 12 + 0.3) * 0.45;
      left.rotation.z = Math.sin(time * 0.9) * 0.10;
      right.rotation.z = -Math.sin(time * 0.9) * 0.10;
      dots.rotation.z = time * 0.30 + excite * time * 1.8;
      g.scale.setScalar(1 + Math.sin(time * 1.8) * 0.04 + excite * 0.15);
      g.position.y = Math.sin(time * 1.35) * 0.03 + excite * 0.08 * Math.abs(Math.sin(time * 10));
    };
    return g;
  };

  /* ── 第五题：五套有独立轮廓的顶部主体 ─────────────────────── */

  const topperBuilders = {};

  topperBuilders.galaxy = function (accent, glow, pal) {
    const g = new T.Group();
    const c1 = pal.accents[0] || '#79aaff', c2 = pal.accents[1] || '#b793ff';
    const starMat = mat(mix(c1, '#d7edff', 0.18), { roughness: 0.15, metalness: 0.66, glow: 0.45 });
    const bright = mat(mix(accent, '#ffffff', 0.32), { roughness: 0.13, metalness: 0.42, glow: 0.88 });
    const ringMat = mat(mix(c2, '#e8f7ff', 0.22), { roughness: 0.18, metalness: 0.72, glow: 0.50 });
    const star = add(g, starGeo(8, 0.59, 0.19, 0.16, 0.055), starMat);
    add(g, new T.OctahedronGeometry(0.255, 0), bright, [0, 0, 0.155], [0, 0, 0], [0.82, 1.24, 0.64]);
    const orbits = new T.Group(); g.add(orbits);
    const ringA = add(orbits, new T.TorusGeometry(0.82, 0.048, 8, 48), ringMat, [0, -0.04, 0], [1.06, 0.20, 0.16]);
    const ringB = add(orbits, new T.TorusGeometry(0.69, 0.024, 6, 42), ringMat, [0, 0.02, 0], [0.34, 0.74, -0.42]);
    const gems = new T.Group(); orbits.add(gems);
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + 0.45;
      add(gems, new T.OctahedronGeometry(0.085 + (i % 2) * 0.025, 0), i % 2 ? bright : starMat,
        [Math.cos(a) * 0.87, Math.sin(a) * 0.30 - 0.04, Math.sin(a) * 0.56], [0.5, 0.7, a]);
    }
    g.userData.tick = function (time, excite) {
      orbits.rotation.y = time * 0.28 + excite * time * 1.8;
      orbits.rotation.z = Math.sin(time * 0.55) * 0.07;
      ringA.rotation.z = time * 0.16;
      ringB.rotation.z = -time * 0.25;
      gems.rotation.y = time * 0.52 + excite * time * 2.2;
      star.scale.setScalar(1 + Math.sin(time * 1.8) * 0.035 + excite * 0.16);
    };
    return g;
  };

  topperBuilders.festive = function (accent, glow, pal) {
    const g = new T.Group();
    const warm = mat('#ffe18a', { roughness: 0.16, metalness: 0.76, glow: 0.58 });
    const red = mat(pal.accents[0] || '#ff5d68', { roughness: 0.20, metalness: 0.42, glow: 0.46 });
    const cream = mat('#fff8df', { roughness: 0.20, metalness: 0.48, glow: 0.62 });
    const star = add(g, starGeo(5, 0.64, 0.285, 0.22, 0.07), warm);
    add(g, starGeo(5, 0.38, 0.168, 0.14, 0.045), red, [0, 0.0, 0.15], [0, 0, Math.PI]);
    add(g, new T.OctahedronGeometry(0.16, 0), cream, [0, 0, 0.265], [0, 0, 0], [0.86, 1.15, 0.58]);
    const beads = new T.Group(); g.add(beads);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12 + 0.26, rr = i % 2 ? 0.84 : 0.94;
      add(beads, new T.SphereGeometry(i % 2 ? 0.054 : 0.075, 10, 8), i % 2 ? red : warm,
        [Math.cos(a) * rr, Math.sin(a) * rr, i % 2 ? -0.03 : 0.01]);
    }
    [-1, 1].forEach(function (s) {
      add(g, new T.ConeGeometry(0.16, 0.60, 4), red, [s * 0.39, -0.46, -0.08], [0, 0, s * 2.30], [1, 1, 0.22]);
      add(g, new T.ConeGeometry(0.10, 0.40, 4), cream, [s * 0.26, -0.45, -0.10], [0, 0, s * 2.45], [1, 1, 0.20]);
    });
    add(g, new T.TorusGeometry(0.86, 0.025, 6, 44), warm, [0, 0, -0.04], [0.8, 0.1, 0.18]);
    g.userData.tick = function (time, excite) {
      beads.rotation.z = time * 0.24 + excite * time * 2.0;
      star.scale.setScalar(1 + Math.sin(time * 2.0) * 0.03 + excite * 0.16);
    };
    return g;
  };

  topperBuilders.quirky = function (accent, glow, pal) {
    const g = new T.Group();
    const lime = mat(pal.accents[0] || '#9cff6b', { roughness: 0.22, metalness: 0.44, glow: 0.44 });
    const pink = mat(pal.accents[1] || '#ff70cc', { roughness: 0.20, metalness: 0.46, glow: 0.52 });
    const cyan = mat(pal.accents[2] || '#6ee7ff', { roughness: 0.18, metalness: 0.52, glow: 0.58 });
    const core = new T.Group(); g.add(core);
    add(core, new T.OctahedronGeometry(0.44, 0), lime, [0, 0.04, 0], [0.18, 0.28, -0.28], [0.78, 1.36, 0.78]);
    add(core, new T.OctahedronGeometry(0.28, 0), pink, [0.12, 0.04, 0.12], [-0.28, -0.22, 0.55], [0.70, 1.12, 0.70]);
    add(core, new T.OctahedronGeometry(0.11, 0), cyan, [-0.30, -0.20, 0.24], [0, 0, 0.55]);
    const atom = new T.Group(); g.add(atom);
    add(atom, new T.TorusGeometry(0.72, 0.050, 8, 42), cyan, [0, 0, 0], [1.15, 0.15, 0.34]);
    add(atom, new T.TorusGeometry(0.64, 0.042, 8, 42), pink, [0, 0, 0], [0.33, 1.10, -0.52]);
    add(atom, new T.TorusGeometry(0.86, 0.028, 6, 42), lime, [0, 0, 0], [0.45, 0.24, 0.68]);
    const satellites = new T.Group(); g.add(satellites);
    const shapes = [new T.BoxGeometry(0.19, 0.19, 0.19), new T.TetrahedronGeometry(0.17), new T.OctahedronGeometry(0.14)];
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 + 0.35;
      add(satellites, shapes[i], [lime, pink, cyan][i], [Math.cos(a) * 0.96, Math.sin(a) * 0.64, Math.sin(a) * 0.38], [0.7, a, a * 0.7]);
    }
    g.userData.tick = function (time, excite) {
      core.rotation.y = Math.sin(time * 0.9) * 0.35 + excite * time * 2.4;
      core.rotation.z = Math.sin(time * 0.68 + 0.3) * 0.18;
      atom.rotation.y = time * 0.42 + excite * time * 1.8;
      atom.rotation.x = Math.sin(time * 0.49) * 0.22;
      satellites.rotation.y = -time * 0.45 - excite * time * 2.0;
      satellites.rotation.z = Math.sin(time * 0.7) * 0.08;
      satellites.children.forEach(function (m, i) { m.rotation.x = time * (0.55 + i * 0.14); m.rotation.y = time * 0.6 + i; });
      g.scale.setScalar(1 + Math.sin(time * 1.7) * 0.035 + excite * 0.15);
    };
    return g;
  };

  topperBuilders.dreamy = function (accent, glow, pal) {
    const g = new T.Group();
    const moonMat = mat(mix(pal.accents[0] || '#ff9ee5', '#ffcbe8', 0.16), { roughness: 0.20, metalness: 0.40, glow: 0.38 });
    const crystal = mat(mix(accent, '#e7ffff', 0.34), { roughness: 0.12, metalness: 0.30, glow: 0.85 });
    const gold = mat('#ffe4a3', { roughness: 0.18, metalness: 0.68, glow: 0.50 });
    const s = new T.Shape(); s.absarc(0, 0, 0.74, 0, TAU, false);
    const hole = new T.Path(); hole.absarc(0.31, 0.03, 0.61, 0, TAU, true); s.holes.push(hole);
    const moon = add(g, extrude(s, 0.24, 0.055, 18), moonMat, [-0.14, 0.06, 0], [0, 0, -0.17]);
    const star = add(g, starGeo(5, 0.25, 0.105, 0.12, 0.035), crystal, [0.28, 0.12, 0.19], [0, 0, 0.16]);
    const drops = new T.Group(); g.add(drops);
    [[-0.32, -0.53, 0.16], [-0.41, 0.40, 0.11], [-0.05, -0.80, 0.10]].forEach(function (p, i) {
      tubeBetween(drops, [p[0] * 0.48, p[1] * 0.48, -0.03], [p[0], p[1], 0], 0.014, gold);
      add(drops, new T.OctahedronGeometry(p[2], 0), i === 1 ? crystal : moonMat, [p[0], p[1], 0], [0, 0, 0.18], [0.68, 1.10, 0.68]);
    });
    add(g, new T.TorusGeometry(0.89, 0.026, 6, 46), gold, [0, 0, -0.10], [0.65, 0.25, 0.1]);
    g.userData.tick = function (time, excite) {
      moon.rotation.z = -0.17 + Math.sin(time * 0.82) * 0.07 + excite * 0.14 * Math.sin(time * 10);
      star.rotation.y = time * 0.72 + excite * time * 2.8;
      star.scale.setScalar(1 + Math.sin(time * 2.2) * 0.06 + excite * 0.20);
      drops.rotation.z = Math.sin(time * 0.74) * 0.07;
      drops.children.forEach(function (m, i) { m.position.y += 0; m.rotation.y = time * (0.45 + i * 0.12); });
    };
    return g;
  };

  topperBuilders.wonder = function (accent, glow, pal) {
    const g = new T.Group();
    const mint = mat(pal.accents[0] || '#5ef2cf', { roughness: 0.18, metalness: 0.48, glow: 0.58 });
    const gold = mat(pal.accents[1] || '#ffe17a', { roughness: 0.15, metalness: 0.64, glow: 0.66 });
    const sky = mat(pal.accents[2] || '#86b7ff', { roughness: 0.18, metalness: 0.40, glow: 0.54 });
    const white = mat('#f1fff7', { roughness: 0.15, metalness: 0.25, glow: 0.88 });
    const head = add(g, new T.IcosahedronGeometry(0.34, 1), white, [0.10, 0.30, 0.04]);
    add(head, new T.OctahedronGeometry(0.115, 0), gold, [0, 0, 0.30]);
    function leafTail(points, colorMat, z) {
      const s = new T.Shape();
      s.moveTo(0, 0.22);
      s.bezierCurveTo(-0.24, 0.11, -0.48, -0.38, points[0], points[1]);
      s.bezierCurveTo(-0.40, -0.64, -0.15, -0.51, 0, -0.18);
      s.closePath();
      const mesh = add(g, extrude(s, 0.085, 0.03, 10), colorMat, [0.02, 0.16, z], [0, 0, points[2]]);
      return mesh;
    }
    const tails = new T.Group(); g.add(tails);
    const a = leafTail([-0.62, -0.72, -0.24], mint, -0.10);
    const b = leafTail([-0.16, -1.02, 0.06], gold, 0.03);
    const c = leafTail([0.34, -0.86, 0.34], sky, 0.12);
    tails.add(a, b, c);
    const wind = new T.Group(); g.add(wind);
    add(wind, new T.TorusGeometry(0.70, 0.034, 6, 44, Math.PI * 1.42), mint, [0, 0.07, -0.06], [0.42, 0.38, 0.45]);
    add(wind, new T.TorusGeometry(0.56, 0.026, 6, 38, Math.PI * 1.28), gold, [0, 0.02, -0.02], [1.15, -0.25, 0.46]);
    const sparks = new T.Group(); g.add(sparks);
    [[0.72, 0.72, 0.11], [-0.77, 0.34, 0.10], [0.65, -0.56, 0.07], [-0.52, -0.53, 0.06]].forEach(function (p, i) {
      add(sparks, new T.OctahedronGeometry(p[2], 0), i % 2 ? white : gold, [p[0], p[1], 0.03 + i * 0.015], [0, 0, Math.PI / 4]);
    });
    g.userData.tick = function (time, excite) {
      head.rotation.y = time * 0.52 + excite * time * 2.4;
      head.position.y = 0.30 + Math.sin(time * 1.6) * 0.045;
      a.rotation.z = -0.24 + Math.sin(time * 1.35) * 0.10 + excite * 0.22 * Math.sin(time * 10);
      b.rotation.z = 0.06 + Math.sin(time * 1.35 + 1.2) * 0.12 + excite * 0.20 * Math.sin(time * 10 + 0.5);
      c.rotation.z = 0.34 + Math.sin(time * 1.35 + 2.2) * 0.13 + excite * 0.24 * Math.sin(time * 10 + 1.1);
      wind.rotation.y = time * 0.44 + excite * time * 2.1;
      wind.rotation.z = Math.sin(time * 0.8) * 0.20;
      sparks.children.forEach(function (m, i) { m.rotation.z = time * (0.8 + i * 0.13); m.scale.setScalar(0.82 + 0.28 * Math.sin(time * 2.4 + i)); });
    };
    return g;
  };

  function create(id, options) {
    const fn = builders[id];
    if (!fn) return null;
    options = options || {};
    const accent = options.accent || accents[id] || '#ffffff';
    const glow = options.glow || accent;
    const body = fn(accent, glow, options);
    // Keep the factory's animated root separate from the renderer-owned scale/orientation wrapper.
    // Several charms breathe or hop by animating their own root; that must not erase fit-to-tree scale.
    const root = new T.Group();
    root.name = 'charm:' + id;
    root.add(body);
    root.userData.charmId = id;
    root.userData.charmBody = body;
    root.userData.tick = body.userData.tick;
    return root;
  }

  function createTopper(vibe, options) {
    const fn = topperBuilders[vibe] || topperBuilders.galaxy;
    options = options || {};
    const pal = options.palette || {};
    if (!pal.accents) pal.accents = ['#79aaff', '#b793ff', '#6ee7ff', '#ffe17a', '#ffffff'];
    if (!pal.garland) pal.garland = pal.accents;
    const body = fn(options.accent || '#ffffff', options.glow || '#ffffff', pal);
    const root = new T.Group();
    root.name = 'topper:' + vibe;
    root.add(body);
    root.userData.topperId = vibe;
    root.userData.body = body;
    root.userData.tick = body.userData.tick;
    return root;
  }

  window.SnowCharms = {
    create: create,
    createTopper: createTopper,
    has: function (id) { return !!builders[id]; },
    hasTopper: function (vibe) { return !!topperBuilders[vibe]; },
    ids: Object.keys(builders),
    accents: accents
  };
})();
