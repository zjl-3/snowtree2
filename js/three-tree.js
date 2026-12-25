(function () {
  'use strict';

  const T = window.THREE;
  if (!T || !window.SnowThreeGenerators) {
    window.SnowThreeTree = {
      supported: false, active: false,
      prepare: () => Promise.reject(new Error('3D engine unavailable')),
      show: () => Promise.reject(new Error('3D engine unavailable')),
      hide() {}, clear() {}, finishGrowth() {}, setInteractive() {}, exportArtwork: () => Promise.reject(new Error('3D engine unavailable'))
    };
    return;
  }

  const G = window.SnowThreeGenerators;
  const Charms = window.SnowCharms;
  const TAU = Math.PI * 2;
  const clamp = G.clamp, lerp = G.lerp, smooth = G.smooth;
  const V3 = (x, y, z) => new T.Vector3(x || 0, y || 0, z || 0);
  const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeOutBack = t => { t = clamp(t, 0, 1); const c = 1.32, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const easeInOut = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  function detectWebGL() {
    try {
      const c = document.createElement('canvas');
      const gl = window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
      if (!gl) return false;
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      return true;
    } catch (_) { return false; }
  }

  function decodeColor(value) {
    return new T.Color(value || '#ffffff');
  }

  class ThreeTreeRenderer {
    constructor() {
      this.supported = detectWebGL();
      this.canvas = document.getElementById('tree-canvas');
      if (!this.canvas) {
        this.canvas = document.createElement('canvas');
        this.canvas.id = 'tree-canvas';
        this.canvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(this.canvas);
      }
      this.renderer = null;
      this.scene = null;
      this.camera = null;
      this.worldGroup = null;
      this.treePivot = null;
      this.root = null;
      this.currentProfile = null;
      this.profileKey = '';
      this.layoutFn = null;
      this.iconTextures = new Map();
      this.glowTexture = null;
      this.tier = 'high';
      this.width = 1; this.height = 1; this.dpr = 1;
      this.visible = false; this.complete = false; this.growing = false; this.interactive = false;
      this.growthDuration = 4700; this.growthStart = 0; this.growthTime = 0; this.mode = 'hidden';
      this.lastNow = performance.now();
      this.elapsed = 0;
      this.yaw = -0.66; this.targetYaw = -0.30; this.pitch = 0.05; this.targetPitch = 0.05; this.zoom = 1; this.targetZoom = 1;
      this.lastInteraction = 0;
      this.pointers = new Map(); this.dragPointer = null; this.pinchDistance = 0;
      this.focusBoost = 0;
      this.recording = false; this.recordingState = null; this.recordingLayout = null; this.recordWish = 0;
      this.wishPulse = 0;
      this.onAnswerPick = null;
      this._answerRay = new T.Raycaster();
      this._tapDown = null;
      this._answerNdc = new T.Vector2();
      this._frame = this._frame.bind(this);
      this._bindControls();
      window.addEventListener('resize', () => this.resize());
      if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize());
      requestAnimationFrame(this._frame);
    }

    _chooseTier() {
      const w = window.innerWidth;
      const cores = navigator.hardwareConcurrency || 4;
      const mem = navigator.deviceMemory || 4;
      if (w < 350 || cores <= 2 || mem <= 2) return 'low';
      if (w < 820 || cores <= 4 || mem <= 4) return 'medium';
      return 'high';
    }

    _tierDpr() {
      const base = window.devicePixelRatio || 1;
      const cap = this.tier === 'high' ? 1.75 : this.tier === 'medium' ? 1.50 : 1.25;
      return Math.min(base, cap);
    }

    _makeGlowTexture(size) {
      const c = document.createElement('canvas'); c.width = c.height = size || 160;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(c.width / 2, c.height / 2, 0, c.width / 2, c.height / 2, c.width / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.14, 'rgba(255,255,255,.92)'); g.addColorStop(0.34, 'rgba(255,255,255,.42)'); g.addColorStop(0.68, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace; tex.userData.keep = true;
      return tex;
    }

    _loadIconTexture(iconName) {
      if (this.iconTextures.has(iconName)) return Promise.resolve(this.iconTextures.get(iconName));
      return new Promise(resolve => {
        const svg = window.SnowIcons.get(iconName).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" style="color:#ffffff" ');
        const img = new Image();
        let done = false;
        const finish = ok => {
          if (done) return; done = true;
          const c = document.createElement('canvas'); c.width = c.height = 256;
          const ctx = c.getContext('2d');
          ctx.clearRect(0, 0, 256, 256);
          if (ok) {
            ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.45)'; ctx.shadowBlur = 10; ctx.drawImage(img, 23, 23, 210, 210); ctx.restore();
          } else {
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(128, 128, 58, 0, TAU); ctx.fill();
          }
          const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.userData.keep = true; tex.needsUpdate = true;
          this.iconTextures.set(iconName, tex); resolve(tex);
        };
        img.onload = () => finish(true); img.onerror = () => finish(false);
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        window.setTimeout(() => finish(false), 1800);
      });
    }

    async prepare(profile) {
      if (!this.supported) throw new Error('WebGL unavailable');
      this.tier = this._chooseTier();
      if (!this.glowTexture) this.glowTexture = this._makeGlowTexture(160);
      await Promise.all(profile.answers.map(a => this._loadIconTexture(a.icon)));
      return this.tier;
    }

    _initRenderer() {
      if (this.renderer) return;
      this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.autoClear = false;
      if ('outputColorSpace' in this.renderer) this.renderer.outputColorSpace = T.SRGBColorSpace;
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.02;
      this.dpr = this._tierDpr();
      this.renderer.setPixelRatio(this.dpr);
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(32, 0.9, 0.1, 60);
      this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.supported = false; this.canvas.style.opacity = '0'; });
    }

    _clearScene() {
      if (!this.scene) return;
      this.scene.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        mats.forEach(m => {
          if (m.map && !m.map.userData.keep) m.map.dispose();
          m.dispose();
        });
      });
      this.scene.clear();
      this.worldGroup = this.treePivot = null;
      this.refs = null;
    }

    _setLayout(layoutFn) { this.layoutFn = layoutFn || null; }

    _layout() {
      if (this.layoutFn) {
        try {
          const r = this.layoutFn();
          if (r && r.w > 20 && r.h > 20) return r;
        } catch (_) {}
      }
      const w = this.width, h = this.height;
      const pw = Math.min(w * 0.86, h * 0.62);
      return { x: (w - pw) / 2, y: Math.max(20, (h - pw / 0.9) * 0.45), w: pw, h: pw / 0.9 };
    }

    resize() {
      if (this.recording) return;
      const w = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 390);
      const h = Math.max(480, window.innerHeight || document.documentElement.clientHeight || 780);
      this.width = w; this.height = h;
      if (!this.renderer) return;
      const dpr = this._tierDpr();
      if (Math.abs(dpr - this.dpr) > 0.01 || this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
        this.dpr = dpr;
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(w, h, false);
      }
    }

    _buildLights(root, profile, shape) {
      const pal = shape.palette;
      const hemi = new T.HemisphereLight(decodeColor('#e5f6ff'), decodeColor(pal.mid[0]), 1.62);
      root.add(hemi);
      const key = new T.DirectionalLight(decodeColor('#fff8e9'), 2.72);
      key.position.set(-4.2, 8.2, 6.4); root.add(key);
      const cool = new T.DirectionalLight(decodeColor(pal.light[1]), 1.25);
      cool.position.set(5.5, 3.6, 3.2); root.add(cool);
      const rimA = new T.PointLight(decodeColor(pal.aura[0]), 32, 20, 2.0);
      rimA.position.set(-4.0, 3.0, -3.8); root.add(rimA);
      const rimB = new T.PointLight(decodeColor(pal.accents[1] || pal.aura[2]), 26, 18, 2.0);
      rimB.position.set(3.8, 4.5, -3.0); root.add(rimB);
      const fill = new T.PointLight(decodeColor(pal.accents[0]), 25, 14, 2.0);
      fill.position.set(1.6, 2.4, 4.6); root.add(fill);
      this.refs.lights.push({ node: rimA, base: 32, phase: 1.2 }, { node: rimB, base: 26, phase: 2.7 }, { node: fill, base: 25, phase: 4.1 });
    }

    _taperedTube(points, radiusAt, tubular, radial) {
      const curve = new T.CatmullRomCurve3(points, false, 'catmullrom', 0.35);
      const frames = curve.computeFrenetFrames(tubular, false);
      const positions = [], normals = [], uvs = [], indices = [];
      for (let i = 0; i <= tubular; i++) {
        const u = i / tubular, p = curve.getPointAt(u), r = radiusAt(u);
        const n = frames.normals[i], b = frames.binormals[i];
        for (let j = 0; j <= radial; j++) {
          const v = j / radial * TAU, sin = Math.sin(v), cos = -Math.cos(v);
          const nx = cos * n.x + sin * b.x, ny = cos * n.y + sin * b.y, nz = cos * n.z + sin * b.z;
          positions.push(p.x + r * nx, p.y + r * ny, p.z + r * nz);
          normals.push(nx, ny, nz); uvs.push(u, j / radial);
        }
      }
      for (let i = 0; i < tubular; i++) for (let j = 0; j < radial; j++) {
        const a = i * (radial + 1) + j, b = (i + 1) * (radial + 1) + j, c = (i + 1) * (radial + 1) + j + 1, d = i * (radial + 1) + j + 1;
        indices.push(a, b, d, b, c, d);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices); geo.computeBoundingSphere();
      return geo;
    }

    _buildTrunk(profile, shape) {
      const pal = shape.palette;
      const points = [];
      for (let i = 0; i <= 8; i++) points.push(shape.centerAt(i / 8 * 0.49));
      const geo = this._taperedTube(points, u => lerp(0.205, 0.064, Math.pow(u, 0.86)), 26, 10);
      const mat = new T.MeshStandardMaterial({ color: decodeColor(pal.trunk), roughness: 0.80, metalness: 0.10, emissive: decodeColor(pal.aura[0]), emissiveIntensity: 0.06 });
      const trunk = new T.Mesh(geo, mat); trunk.castShadow = false;
      const group = new T.Group(); group.add(trunk);

      const rootMat = new T.MeshStandardMaterial({ color: decodeColor(pal.trunk), roughness: 0.84, metalness: 0.08 });
      const rootRng = G.mulberry32((profile.seed ^ 0x72f011d1) >>> 0);
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5 + rootRng() * 0.42, len = 0.46 + rootRng() * 0.22;
        const dir = V3(Math.cos(a), 0, Math.sin(a));
        const pts = [V3(dir.x * 0.05, 0.30, dir.z * 0.05), dir.clone().multiplyScalar(len * 0.36).setY(0.15), dir.clone().multiplyScalar(len * 0.76).setY(0.07), dir.clone().multiplyScalar(len).setY(0.025)];
        const rgeo = this._taperedTube(pts, u => lerp(0.074, 0.020, u), 10, 6);
        group.add(new T.Mesh(rgeo, rootMat));
      }
      // A subtle collar catches the profile color without looking like a planter.
      const collar = new T.Mesh(new T.TorusGeometry(0.21, 0.025, 6, 30), new T.MeshStandardMaterial({ color: decodeColor(pal.light[1]), emissive: decodeColor(pal.light[0]), emissiveIntensity: 0.40, roughness: 0.38, metalness: 0.45 }));
      collar.rotation.x = Math.PI / 2; collar.position.set(shape.centerAt(0.015).x, 0.09, shape.centerAt(0.015).z); group.add(collar);
      this.treePivot.add(group);
      this.refs.trunk = group;
    }

    _buildBranches(profile, shape, branches) {
      const pal = shape.palette;
      const segments = [];
      const radial = shape.limits.radialSegments;
      const up = V3(0, 1, 0);
      branches.all.forEach(branch => {
        const n = branch.kind === 'primary' ? (branch.span > 0.75 ? 8 : 6) : 4;
        const arr = [];
        let prev = G.bezierPoint(branch, 0);
        for (let j = 1; j <= n; j++) {
          const u = j / n, next = G.bezierPoint(branch, u);
          const delta = next.clone().sub(prev), len = delta.length();
          const mid = prev.clone().add(next).multiplyScalar(0.5);
          const quat = new T.Quaternion().setFromUnitVectors(up, delta.clone().normalize());
          const thickness = branch.thickness * lerp(1.0, 0.24, (j - 0.5) / n);
          const color = branch.layer === 0 ? pal.dark[j % 3] : branch.layer === 1 ? (j % 2 ? pal.mid[0] : pal.mid[1]) : (j % 2 ? pal.mid[2] : pal.light[0]);
          const rec = {
            branch, part: j - 1, parts: n, pos: mid, quat, scale: V3(thickness, len * 1.035, thickness),
            color: decodeColor(color).multiplyScalar(branch.layer === 0 ? 0.72 : 0.94), zero: new T.Matrix4().makeScale(0, 0, 0)
          };
          arr.push(rec); segments.push(rec); prev = next;
        }
        branch._segments = arr;
      });
      const geo = new T.CylinderGeometry(0.74, 1, 1, radial, 1, false);
      const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.76, metalness: 0.10, emissive: decodeColor(pal.mid[0]), emissiveIntensity: 0.05 });
      const mesh = new T.InstancedMesh(geo, mat, segments.length);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false;
      const zero = new T.Matrix4().makeScale(0, 0, 0);
      segments.forEach((s, i) => { mesh.setMatrixAt(i, zero); mesh.setColorAt(i, s.color); });
      mesh.instanceColor.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true;
      this.treePivot.add(mesh);
      this.refs.branchMesh = mesh; this.refs.branchSegments = segments;
    }

    _makeSprigGeometry() {
      const positions = [], normals = [];
      const pushTri = (a, b, c, n) => { positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); for (let i = 0; i < 3; i++) normals.push(n.x, n.y, n.z); };
      const levels = [0.08, 0.16, 0.25, 0.34, 0.44, 0.54, 0.64, 0.74, 0.83];
      levels.forEach((h, i) => {
        const blades = 2;
        for (let k = 0; k < blades; k++) {
          const a = i * 1.18 + k * Math.PI + 0.2 + (k ? 0.34 : 0);
          const radial = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-Math.sin(a), 0, Math.cos(a));
          const len = lerp(0.52, 0.25, i / (levels.length - 1)) * (k ? 0.88 : 1);
          const lift = 0.05 + len * 0.30;
          const base = V3(0, h, 0), left = radial.clone().multiplyScalar(len * 0.44).addScaledVector(side, -len * 0.078).add(V3(0, h + lift * 0.42, 0));
          const tip = radial.clone().multiplyScalar(len).addScaledVector(side, len * 0.035).add(V3(0, h + lift, 0));
          const right = radial.clone().multiplyScalar(len * 0.44).addScaledVector(side, len * 0.078).add(V3(0, h + lift * 0.42, 0));
          const n = side.clone().multiplyScalar(-1); n.normalize();
          pushTri(base, left, tip, n); pushTri(base, tip, right, n);
        }
      });
      const topBase = V3(0, 0.82, 0), topL = V3(0.085, 0.95, 0.035), topTip = V3(0, 1.10, 0), topR = V3(-0.085, 0.95, -0.035);
      pushTri(topBase, topL, topTip, V3(0, 0, 1)); pushTri(topBase, topTip, topR, V3(0, 0, 1));
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      geo.computeBoundingSphere();
      return geo;
    }

    _buildFoliage(profile, shape, sprigs) {
      const pal = shape.palette;
      const geo = this._makeSprigGeometry();
      const glassy = shape.vibe === 'dreamy';
      const metal = shape.vibe === 'galaxy' ? 0.34 : shape.vibe === 'quirky' ? 0.20 : glassy ? 0.30 : shape.vibe === 'festive' ? 0.14 : shape.vibe === 'wonder' ? 0.20 : 0.10;
      const rough = shape.vibe === 'galaxy' ? 0.40 : glassy ? 0.22 : shape.vibe === 'festive' ? 0.60 : 0.68;
      const mat = new T.MeshStandardMaterial({
        color: 0xffffff, vertexColors: true, side: T.DoubleSide, roughness: rough, metalness: metal,
        emissive: decodeColor(glassy ? pal.accents[1] : pal.mid[1]),
        emissiveIntensity: shape.vibe === 'galaxy' ? 0.34 : shape.vibe === 'quirky' ? 0.22 : glassy ? 0.24 : shape.vibe === 'wonder' ? 0.14 : 0.18,
        transparent: glassy, opacity: glassy ? 0.92 : 1, depthWrite: true
      });
      const mesh = new T.InstancedMesh(geo, mat, sprigs.length);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false;
      const zero = new T.Matrix4().makeScale(0, 0, 0);
      sprigs.forEach((s, i) => { s.matrix = new T.Matrix4(); s.lastP = -1; mesh.setMatrixAt(i, zero); mesh.setColorAt(i, s.color); });
      mesh.instanceColor.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true;
      this.treePivot.add(mesh);
      this.refs.foliageMesh = mesh; this.refs.sprigs = sprigs;

      // Galaxy trees gain translucent crystal shards between the needles.
      if (shape.vibe === 'galaxy') {
        const rng = G.mulberry32((profile.seed ^ 0x741ca11) >>> 0);
        const shardCount = Math.min(220, Math.round(sprigs.length * 0.14));
        const smat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, depthWrite: false });
        const smesh = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), smat, shardCount);
        smesh.instanceMatrix.setUsage(T.DynamicDrawUsage); smesh.frustumCulled = false;
        const list = [];
        for (let i = 0; i < shardCount; i++) {
          const src = sprigs[Math.floor(rng() * sprigs.length)];
          const pos = src.pos.clone().add(V3((rng() - 0.5) * 0.45, (rng() - 0.5) * 0.32, (rng() - 0.5) * 0.45));
          const sc = 0.035 + rng() * 0.085, q = new T.Quaternion().setFromEuler(new T.Euler(rng() * TAU, rng() * TAU, rng() * TAU));
          const col = decodeColor(pal.accents[(rng() * pal.accents.length) | 0]);
          const rec = { pos, quat: q, scale: V3(sc * (0.5 + rng() * .6), sc * (0.7 + rng() * 1.0), sc * (0.5 + rng() * .6)), start: Math.min(0.86, src.start + 0.05 + rng() * 0.08), dur: 0.08, zero, lastP: -1, matrix: new T.Matrix4() };
          list.push(rec); smesh.setMatrixAt(i, zero); smesh.setColorAt(i, col);
        }
        smesh.instanceColor.needsUpdate = true; smesh.instanceMatrix.needsUpdate = true;
        this.treePivot.add(smesh);
        this.refs.shardMesh = smesh; this.refs.shards = list;
      }
    }

    _buildRibbons(profile, shape, lighting) {
      const pal = shape.palette;
      const items = [];
      const matProps = { roughness: 0.32, metalness: shape.vibe === 'festive' ? 0.40 : 0.28, emissiveIntensity: shape.vibe === 'festive' ? 0.20 : 0.24 };
      lighting.ribbons.forEach((rib, idx) => {
        const curve = new T.CatmullRomCurve3(rib.points, false, 'catmullrom', 0.5);
        const tubular = this.tier === 'low' ? 110 : 170;
        const radius = shape.vibe === 'festive' ? 0.034 : shape.vibe === 'galaxy' ? 0.011 : shape.vibe === 'quirky' ? 0.026 : shape.vibe === 'dreamy' ? 0.019 : 0.027;
        const geo = new T.TubeGeometry(curve, tubular, radius, 5, false);
        const c = decodeColor(shape.vibe === 'festive' ? (idx % 2 === 0 ? pal.accents[0] : pal.accents[1]) : rib.color);
        const mat = shape.vibe === 'galaxy'
          ? new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.58, blending: T.AdditiveBlending, depthWrite: false })
          : new T.MeshStandardMaterial({ color: c, emissive: c.clone().multiplyScalar(0.72), emissiveIntensity: matProps.emissiveIntensity, roughness: matProps.roughness, metalness: matProps.metalness, transparent: shape.vibe === 'wonder', opacity: shape.vibe === 'wonder' ? 0.66 : 1 });
        const mesh = new T.Mesh(geo, mat);
        const total = geo.index ? geo.index.count : geo.attributes.position.count;
        geo.setDrawRange(0, 0);
        this.treePivot.add(mesh);
        const item = { mesh, total, start: 0.34 + idx * 0.06, dur: 0.26, beads: null, beadCount: 0, base: rib.color };

        if (shape.vibe === 'dreamy') {
          const step = 5, beadPts = [];
          for (let i = 0; i < rib.points.length; i += step) beadPts.push(rib.points[i]);
          const bgeo = new T.SphereGeometry(1, 9, 7);
          const bmat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.42, emissive: decodeColor(pal.accents[0]), emissiveIntensity: 0.18 });
          const bmesh = new T.InstancedMesh(bgeo, bmat, beadPts.length); bmesh.count = 0; bmesh.frustumCulled = false;
          beadPts.forEach((p, i) => {
            const rr = 0.045 + (i % 3) * 0.011;
            bmesh.setMatrixAt(i, new T.Matrix4().compose(p, new T.Quaternion(), V3(rr, rr, rr)));
            bmesh.setColorAt(i, decodeColor(pal.accents[(i + idx) % pal.accents.length]));
          });
          bmesh.instanceMatrix.needsUpdate = true; bmesh.instanceColor.needsUpdate = true;
          this.treePivot.add(bmesh); item.beads = bmesh; item.beadCount = beadPts.length;
        } else if (shape.vibe === 'festive') {
          const step = 8, beadPts = [];
          for (let i = 2; i < rib.points.length; i += step) beadPts.push(rib.points[i]);
          const bgeo = new T.SphereGeometry(1, 8, 6);
          const bmat = new T.MeshStandardMaterial({ color: decodeColor(pal.accents[1]), roughness: 0.22, metalness: 0.72, emissive: decodeColor(pal.accents[1]), emissiveIntensity: 0.26 });
          const bmesh = new T.InstancedMesh(bgeo, bmat, beadPts.length); bmesh.count = 0; bmesh.frustumCulled = false;
          beadPts.forEach((p, i) => bmesh.setMatrixAt(i, new T.Matrix4().compose(p, new T.Quaternion(), V3(0.058, 0.058, 0.058))));
          bmesh.instanceMatrix.needsUpdate = true; this.treePivot.add(bmesh); item.beads = bmesh; item.beadCount = beadPts.length;
        }
        items.push(item);
      });
      this.refs.ribbons = items;
    }

    _makeMedallion(rec, scaleBoost) {
      const r = rec.radius * (scaleBoost || 1), pal = this.currentProfile.palette;
      const group = new T.Group();
      const accent = decodeColor(rec.color), glow = decodeColor(rec.glow || rec.color);
      const discGeo = new T.CylinderGeometry(r, r, r * 0.18, 24, 1); discGeo.rotateX(Math.PI / 2);
      const disc = new T.Mesh(discGeo, new T.MeshStandardMaterial({ color: accent.clone().multiplyScalar(0.42).lerp(decodeColor(pal.dark[0]), 0.48), emissive: accent, emissiveIntensity: 0.20, roughness: 0.25, metalness: 0.52 }));
      const rim = new T.Mesh(new T.TorusGeometry(r * 0.94, r * 0.075, 8, 28), new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.55, roughness: 0.18, metalness: 0.72 }));
      rim.position.z = r * 0.03; group.add(disc, rim);
      const answer = this.currentProfile && this.currentProfile.answers.find(a => a.id === rec.id);
      const tex = this.iconTextures.get(answer ? answer.icon : rec.id);
      if (tex) {
        const plane = new T.Mesh(new T.PlaneGeometry(r * 1.34, r * 1.34), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
        plane.position.z = r * 0.108; group.add(plane);
      }
      const halo = new T.Sprite(new T.SpriteMaterial({ map: this.glowTexture, color: glow, transparent: true, opacity: 0.46, blending: T.AdditiveBlending, depthWrite: false }));
      halo.scale.setScalar(r * 4.5); halo.position.z = -r * 0.10; group.add(halo);
      const cap = new T.Mesh(new T.SphereGeometry(r * 0.12, 8, 6), new T.MeshStandardMaterial({ color: decodeColor('#f4d79a'), metalness: 0.68, roughness: 0.24 }));
      cap.position.y = r + r * 0.08; group.add(cap);
      group.userData.rec = rec; group.userData.baseScale = 1;
      return group;
    }

    _makeAnswerCharm(rec, scaleBoost) {
      const boost = scaleBoost == null ? 1 : scaleBoost;
      let group = null;
      if (Charms && Charms.has(rec.id)) {
        const r = rec.radius * boost;
        const charm = Charms.create(rec.id, { accent: rec.color, glow: rec.glow || rec.color });
        if (charm) {
          group = new T.Group();
          charm.scale.setScalar(r * 1.34);
          charm.position.z = r * 0.045;
          group.add(charm);
          const halo = new T.Sprite(new T.SpriteMaterial({
            map: this.glowTexture, color: decodeColor(rec.glow || rec.color), transparent: true,
            opacity: 0.26, blending: T.AdditiveBlending, depthWrite: false
          }));
          halo.scale.setScalar(r * 3.45);
          halo.position.z = -r * 0.20;
          group.add(halo);
          group.userData.charm = charm;
          group.userData.halo = halo;
          group.userData.rec = rec;
        }
      }
      if (!group) group = this._makeMedallion(rec, boost);
      group.userData.baseScale = 1;
      return group;
    }

    _buildOrnaments(profile, shape, ornamentData) {
      const pal = shape.palette;
      const round = ornamentData.ornaments.filter(o => o.type === 'bauble' && o.kind === 'round');
      const drop = ornamentData.ornaments.filter(o => o.type === 'bauble' && o.kind === 'drop');
      const facet = ornamentData.ornaments.filter(o => o.type === 'bauble' && o.kind === 'facet');
      const ring = ornamentData.ornaments.filter(o => o.type === 'bauble' && o.kind === 'ring');
      const groups = [];
      const makeGroup = (kind, list) => {
        if (!list.length) return;
        let geo;
        if (kind === 'round') geo = new T.SphereGeometry(1, 14, 10);
        else if (kind === 'drop') {
          const pts = [new T.Vector2(0.001, -1.15), new T.Vector2(0.46, -0.90), new T.Vector2(0.84, -0.30), new T.Vector2(1.0, 0.32), new T.Vector2(0.78, 0.82), new T.Vector2(0.34, 1.08), new T.Vector2(0.001, 1.15)];
          geo = new T.LatheGeometry(pts, 12);
        } else if (kind === 'facet') geo = new T.OctahedronGeometry(1, 0);
        else geo = new T.TorusGeometry(0.72, 0.28, 8, 16);
        const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: kind === 'facet' ? 0.16 : 0.25, metalness: kind === 'round' ? 0.66 : 0.58, emissive: decodeColor(pal.mid[0]), emissiveIntensity: 0.07 });
        const mesh = new T.InstancedMesh(geo, mat, list.length);
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false;
        const zero = new T.Matrix4().makeScale(0, 0, 0);
        list.forEach((o, i) => { o._instance = i; o._kind = kind; o._flyFrom = shape.centerAt(Math.max(0.1, o.pos.y / shape.height * 0.64)).addScaledVector(o.normal, 0.08); mesh.setMatrixAt(i, zero); mesh.setColorAt(i, decodeColor(o.color)); });
        mesh.instanceColor.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true;
        this.treePivot.add(mesh);
        groups.push({ mesh, kind, list, zero });
      };
      makeGroup('round', round); makeGroup('drop', drop); makeGroup('facet', facet); makeGroup('ring', ring);
      this.refs.baubleGroups = groups;

      // V3: no more identical round medallions. Each answer becomes its own little 3D charm;
      // the first answer (the wish) becomes smaller charms plus the bespoke crown ornament.
      const answerCharms = [];
      const addAnswerCharm = rec => {
        const group = this._makeAnswerCharm(rec, rec.type === 'star' ? 1.34 : 1);
        group.position.copy(rec.pos); group.scale.setScalar(0.001);
        group.userData.basePos = rec.pos.clone();
        group.userData.baseQuat = new T.Quaternion().setFromUnitVectors(V3(0, 0, 1), rec.normal);
        group.quaternion.copy(group.userData.baseQuat);
        group.userData.flyFrom = shape.centerAt(Math.max(0.12, rec.pos.y / shape.height * 0.62));
        group.userData.baseRoll = (rec.seed - 0.5) * 0.30;
        group.userData.baseScale = 1;
        this.treePivot.add(group); answerCharms.push(group);
        return group;
      };
      ornamentData.ornaments.filter(o => o.type === 'medallion').forEach(addAnswerCharm);
      ornamentData.ornaments.filter(o => o.type === 'star').forEach(addAnswerCharm);
      this.refs.answerCharms = answerCharms;
    }

    _buildSeals(profile, shape, seals) {
      this.orbitGroup = new T.Group(); this.worldGroup.add(this.orbitGroup);
      const groups = seals.map(rec => {
        const group = this._makeAnswerCharm(rec, 0.84);
        group.scale.setScalar(0.001);
        group.userData.rec = rec; group.userData.baseScale = 1;
        group.userData.from = shape.centerAt(0.24 + rec.answerIndex * 0.04);
        this.orbitGroup.add(group); return group;
      });
      this.refs.seals = groups;
    }

    _buildPoints(shape, lighting, atmosphere) {
      const makeMat = () => new T.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPixelRatio: { value: this.dpr }, uReveal: { value: 0 }, uBoost: { value: 0 } },
        vertexShader: `
          attribute vec3 aColor; attribute float aPhase; attribute float aSize; attribute float aOrder;
          uniform float uTime; uniform float uPixelRatio; uniform float uReveal; uniform float uBoost;
          varying vec3 vColor; varying float vAlpha;
          void main(){
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float grow = smoothstep(aOrder - 0.075, aOrder + 0.045, uReveal * 1.16);
            float tw = 0.56 + 0.44 * pow(0.5 + 0.5 * sin(uTime * (1.35 + mod(aPhase, 1.15)) + aPhase), 2.2);
            float shimmer = 0.60 + 0.40 * sin(aPhase * 2.1 + uTime * 2.3);
            vColor = aColor; vAlpha = grow * tw * (1.0 + uBoost * (0.24 + 0.24 * shimmer));
            gl_PointSize = aSize * uPixelRatio * (250.0 / max(1.0, -mv.z)) * (0.72 + 0.28 * tw) * grow * (1.0 + uBoost * (0.30 + 0.38 * shimmer));
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          varying vec3 vColor; varying float vAlpha;
          void main(){
            vec2 p = gl_PointCoord - 0.5; float d = length(p) * 2.0; if(d > 1.0) discard;
            float core = smoothstep(0.34, 0.0, d); float halo = pow(1.0 - d, 2.6);
            gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.76), clamp((core * 0.86 + halo * 0.56) * vAlpha, 0.0, 1.0));
          }`,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending
      });
      const build = (list, group, isDust) => {
        const positions = [], colors = [], phases = [], sizes = [], orders = [];
        list.forEach((p, i) => {
          positions.push(p.pos.x, p.pos.y, p.pos.z); const c = decodeColor(p.color); colors.push(c.r, c.g, c.b);
          phases.push(p.phase || i * 0.8); sizes.push(p.size || 0.20); orders.push(isDust ? clamp((p.start - 0.64) / 0.30, 0, 1) : p.order);
        });
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        geo.setAttribute('aColor', new T.Float32BufferAttribute(colors, 3));
        geo.setAttribute('aPhase', new T.Float32BufferAttribute(phases, 1));
        geo.setAttribute('aSize', new T.Float32BufferAttribute(sizes, 1));
        geo.setAttribute('aOrder', new T.Float32BufferAttribute(orders, 1));
        geo.computeBoundingSphere();
        const mat = makeMat(); const points = new T.Points(geo, mat); points.frustumCulled = false; group.add(points);
        return { points, material: mat, list, isDust };
      };
      const lightObj = build(lighting.lights, this.treePivot, false);
      this.orbitGroup = this.orbitGroup || new T.Group();
      if (!this.orbitGroup.parent) this.worldGroup.add(this.orbitGroup);
      const dustObj = build(atmosphere.dust, this.worldGroup, true);
      this.refs.lightPoints = lightObj; this.refs.dustPoints = dustObj;
    }

    _buildRings(shape, atmosphere) {
      const rings = [];
      atmosphere.rings.forEach((r, i) => {
        const geo = new T.TorusGeometry(r.radius, i === 0 ? 0.009 : 0.006, 5, 120);
        const col = decodeColor(r.color);
        const mat = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
        const mesh = new T.Mesh(geo, mat);
        mesh.position.y = r.y; mesh.rotation.x = r.tiltX; mesh.rotation.z = r.tiltZ; mesh.scale.setScalar(0.001);
        this.worldGroup.add(mesh); rings.push({ mesh, mat, data: r });
      });
      this.refs.orbitRings = rings;
    }

    _buildTopper(profile, shape) {
      const wish = profile.answers[0];
      if (!Charms || !Charms.hasTopper(shape.vibe)) return this._buildTopperLegacy(profile, shape);
      const glow = decodeColor(wish.glow || wish.accent);
      const group = new T.Group();
      const top = shape.centerAt(1); top.y += 0.23 + shape.radius * 0.045;
      group.position.copy(top);
      const spin = new T.Group(); group.add(spin);
      const art = Charms.createTopper(shape.vibe, {
        accent: wish.accent, glow: wish.glow || wish.accent, palette: shape.palette
      });
      // V3 keeps the crown tied to the fifth answer's art direction; the first answer supplies its jewel.
      art.scale.setScalar(0.94);
      spin.add(art);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: this.glowTexture, color: glow, transparent: true, opacity: 0.38, blending: T.AdditiveBlending, depthWrite: false }));
      halo.scale.setScalar(2.35);
      group.add(halo);
      const point = new T.PointLight(glow, 25, 8, 2.0); point.position.set(0, 0.08, 0.45); group.add(point);
      group.scale.setScalar(0.001); this.treePivot.add(group);
      this.refs.topper = { group, spin, halo, point, basePos: top.clone(), art };
    }

    _buildTopperLegacy(profile, shape) {
      const pal = shape.palette, wish = profile.answers[0];
      const accent = decodeColor(wish.accent), glow = decodeColor(wish.glow);
      const group = new T.Group();
      const top = shape.centerAt(1); top.y += 0.25 + shape.radius * 0.045;
      group.position.copy(top);
      const mat = new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.05, roughness: 0.20, metalness: 0.60 });
      const lightMat = new T.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 1.5, roughness: 0.18, metalness: 0.42 });
      const spin = new T.Group(); group.add(spin);

      const starShape = (points, outer, inner) => {
        const s = new T.Shape();
        for (let i = 0; i < points * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / points, rr = i % 2 ? inner : outer; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); }
        s.closePath(); return s;
      };

      if (profile.wishId === 'courage') {
        const star = new T.Mesh(new T.ExtrudeGeometry(starShape(8, 0.58, 0.20), { depth: 0.14, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.04, bevelSegments: 2 }), mat); star.position.z = -0.07; spin.add(star);
        const core = new T.Mesh(new T.OctahedronGeometry(0.18, 0), lightMat); core.scale.set(0.82, 1.15, 0.82); spin.add(core);
        const bolt = new T.Mesh(new T.OctahedronGeometry(0.10, 0), new T.MeshBasicMaterial({ color: 0xfff7d8 })); bolt.position.set(-.04, -.02, .19); bolt.scale.set(.55, 1.55, .36); bolt.rotation.z = -.28; spin.add(bolt);
      } else if (profile.wishId === 'joy') {
        const core = new T.Mesh(new T.IcosahedronGeometry(0.27, 1), lightMat); spin.add(core);
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * TAU, len = i % 2 ? 0.48 : 0.68, ray = new T.Mesh(new T.ConeGeometry(i % 2 ? 0.055 : 0.072, len, 5), i % 2 ? mat : lightMat);
          ray.position.set(Math.cos(a) * (0.28 + len * 0.36), Math.sin(a) * (0.28 + len * 0.36), 0); ray.rotation.z = a - Math.PI / 2; spin.add(ray);
        }
      } else if (profile.wishId === 'freedom') {
        const coreStar = new T.Mesh(new T.ExtrudeGeometry(starShape(4, 0.46, 0.14), { depth: 0.16, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.03, bevelSegments: 1 }), mat); coreStar.position.z = -0.08; spin.add(coreStar);
        [[0.92, -0.22, -0.18, 0.16], [-0.86, -0.28, 0.12, -0.22], [0.66, 0.42, -0.12, 0.38], [-0.62, 0.38, 0.10, -0.42]].forEach(([x, y, z, rz], i) => {
          const wing = new T.Mesh(new T.ConeGeometry(0.16, 1.08, 3), i % 2 ? lightMat : mat); wing.position.set(x * 0.48, y * 0.48 + 0.18, z); wing.scale.set(0.70, 1, 0.25); wing.rotation.z = rz; wing.rotation.y = i % 2 ? 0.25 : -0.25; spin.add(wing);
        });
      } else if (profile.wishId === 'luck') {
        for (let i = 0; i < 4; i++) {
          const petal = new T.Mesh(new T.SphereGeometry(0.25, 16, 10), i % 2 ? mat : lightMat); petal.scale.set(0.74, 1.25, 0.26); petal.position.set(Math.cos(i * Math.PI / 2 + Math.PI / 4) * 0.28, Math.sin(i * Math.PI / 2 + Math.PI / 4) * 0.28, 0); petal.rotation.z = i * Math.PI / 2 + Math.PI / 4 - Math.PI / 2; spin.add(petal);
        }
        const core = new T.Mesh(new T.OctahedronGeometry(0.19, 0), new T.MeshBasicMaterial({ color: 0xfff3ae })); core.scale.z = 0.44; core.position.z = 0.14; spin.add(core);
        const stem = new T.Mesh(new T.CylinderGeometry(0.026, 0.035, 0.46, 6), mat); stem.position.set(0.12, -0.46, 0); stem.rotation.z = -0.18; spin.add(stem);
      } else {
        const diamond = new T.Mesh(new T.OctahedronGeometry(0.46, 0), mat); diamond.scale.set(0.76, 1.30, 0.76); spin.add(diamond);
        const inner = new T.Mesh(new T.OctahedronGeometry(0.23, 0), lightMat); inner.scale.set(0.66, 1.22, 0.66); inner.position.z = 0.04; spin.add(inner);
        const ring = new T.Mesh(new T.TorusGeometry(0.53, 0.028, 7, 36), lightMat); ring.rotation.x = Math.PI / 2.7; spin.add(ring);
        for (let i = 0; i < 4; i++) { const gem = new T.Mesh(new T.OctahedronGeometry(0.085, 0), lightMat); const a = i * TAU / 4 + 0.4; gem.position.set(Math.cos(a) * 0.66, Math.sin(a) * 0.55, -0.08); spin.add(gem); }
      }

      const halo = new T.Sprite(new T.SpriteMaterial({ map: this.glowTexture, color: glow, transparent: true, opacity: 0.62, blending: T.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(2.25); group.add(halo);
      const point = new T.PointLight(glow, 28, 8, 2.0); point.position.set(0, 0.08, 0.45); group.add(point);
      group.scale.setScalar(0.001); this.treePivot.add(group);
      this.refs.topper = { group, spin, halo, point, basePos: top.clone() };
    }

    _buildHeroCompanion(profile, shape) {
      if (!Charms || !Charms.has('fish') || profile.companionId !== 'fish') return;
      const answer = profile.answers[2];
      const group = new T.Group();
      const charm = Charms.create('fish', { accent: answer.accent, glow: answer.glow || answer.accent });
      const unit = shape.height * (shape.vibe === 'quirky' ? 0.071 : 0.062);
      charm.scale.setScalar(unit);
      group.add(charm);
      const halo = new T.Sprite(new T.SpriteMaterial({
        map: this.glowTexture, color: decodeColor(answer.glow || answer.accent), transparent: true,
        opacity: 0.20, blending: T.AdditiveBlending, depthWrite: false
      }));
      halo.scale.setScalar(unit * 3.15); halo.position.z = -unit * 0.42; group.add(halo);
      // The lead flying fish is deliberately outside the silhouette — the tree name should be
      // readable from the art alone, even before reading the title.
      const t = shape.vibe === 'quirky' ? 0.735 : 0.76;
      const center = shape.centerAt(t);
      const rr = shape.radiusAt(t, 0.12);
      const anchor = V3(center.x + rr * 1.10 + shape.radius * 0.12, center.y + shape.height * 0.018, center.z + shape.radius * 0.34 + 0.16);
      group.position.copy(anchor);
      const rec = {
        type: 'hero', group: 'companion', id: 'fish', answerIndex: 2, color: answer.accent,
        glow: answer.glow || answer.accent, radius: unit, phase: 0.7, seed: 0.52,
        normal: V3(0.22, 0.12, 0.96).normalize(), start: 0, dur: 1
      };
      group.userData.rec = rec;
      group.userData.basePos = anchor.clone();
      group.userData.excite = 0;
      group.scale.setScalar(0.001);
      this.treePivot.add(group);
      this.refs.heroCompanion = { group, charm, halo, anchor, phase: 0.7, unit, rec };
    }

    _poseHero(time, g) {
      const hero = this.refs && this.refs.heroCompanion;
      if (!hero) return;
      const p = clamp((g - 0.53) / 0.22, 0, 1);
      if (p <= 0) { hero.group.scale.setScalar(0.001); return; }
      const pop = Math.min(1.08, easeOutBack(p));
      const excite = Math.min(1, hero.group.userData.excite || 0);
      const a = hero.anchor, phase = hero.phase;
      hero.group.position.set(
        a.x + Math.sin(time * 0.52 + phase) * 0.17 + Math.sin(time * 0.23) * 0.05,
        a.y + Math.sin(time * 1.15 + 0.4) * 0.085,
        a.z + Math.sin(time * 0.66 + phase) * 0.14
      );
      hero.group.rotation.set(
        0.035 * Math.sin(time * 0.55 + 0.3),
        -0.16 + Math.sin(time * 0.41 + phase) * 0.16,
        Math.sin(time * 1.05 + phase) * 0.075 + (this.recording ? this.recordWish * 0.16 : (this.wishPulse || 0) * 0.18)
      );
      hero.group.scale.setScalar(Math.max(0.001, pop * (1 + excite * 0.13)));
      hero.halo.material.opacity = 0.17 + Math.sin(time * 1.2 + phase) * 0.025 + excite * 0.2 + (this.recording ? this.recordWish * 0.10 : 0);
      if (hero.charm.userData.tick) hero.charm.userData.tick(time + phase, excite + (this.recording ? this.recordWish * 0.4 : 0));
    }

    _buildGround(profile, shape) {
      const pal = shape.palette;
      const haloMat = new T.MeshBasicMaterial({ map: this.glowTexture, color: decodeColor(pal.light[0]), transparent: true, opacity: 0.62, blending: T.AdditiveBlending, depthWrite: false });
      const halo = new T.Mesh(new T.PlaneGeometry(shape.radius * 4.4, shape.radius * 2.1), haloMat); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.012; this.worldGroup.add(halo);
      const ringMat = new T.MeshBasicMaterial({ color: decodeColor(pal.accents[0]), transparent: true, opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false });
      const ring = new T.Mesh(new T.RingGeometry(shape.radius * 0.96, shape.radius * 1.01, 72), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.022; this.worldGroup.add(ring);
      this.refs.ground = { halo, ring };
    }

    _buildFloaters(profile, shape) {
      if (shape.vibe !== 'quirky' && shape.vibe !== 'galaxy') return;
      const rng = G.mulberry32((profile.seed ^ 0xf10a7e55) >>> 0);
      const count = shape.vibe === 'quirky' ? 18 : 12;
      const items = [];
      for (let i = 0; i < count; i++) {
        const mat = new T.MeshStandardMaterial({ color: decodeColor(shape.palette.accents[i % shape.palette.accents.length]), emissive: decodeColor(shape.palette.accents[i % shape.palette.accents.length]), emissiveIntensity: 0.40, roughness: 0.28, metalness: 0.52 });
        const type = i % 4;
        const geo = type === 0 ? new T.BoxGeometry(0.13, 0.13, 0.13) : type === 1 ? new T.TetrahedronGeometry(0.14) : type === 2 ? new T.TorusGeometry(0.12, 0.027, 6, 14) : new T.OctahedronGeometry(0.12);
        const mesh = new T.Mesh(geo, mat); const a = rng() * TAU, r = shape.radius * (1.25 + rng() * 0.55), y = shape.height * (0.18 + rng() * 0.76);
        mesh.position.set(Math.cos(a) * r, y, Math.sin(a) * r); mesh.rotation.set(rng() * TAU, rng() * TAU, rng() * TAU); mesh.scale.setScalar(0.001);
        this.worldGroup.add(mesh); items.push({ mesh, base: mesh.position.clone(), phase: rng() * TAU, start: 0.72 + rng() * 0.15, speed: 0.3 + rng() * 0.45, baseScale: 0.72 + rng() * 0.6 });
      }
      this.refs.floaters = items;
    }

    _buildScene(profile) {
      this._clearScene();
      this.refs = { lights: [] };
      const shape = new G.TreeStyleController(profile, this.tier);
      this.shape = shape;
      const colors = shape.colors;
      this.worldGroup = new T.Group(); this.scene.add(this.worldGroup);
      this.treePivot = new T.Group(); this.worldGroup.add(this.treePivot);

      this._buildLights(this.scene, profile, shape);
      this._buildGround(profile, shape);
      const branches = G.BranchGenerator.generate(profile, shape);
      const sprigs = G.FoliageGenerator.generate(profile, shape, branches, colors);
      const ornaments = G.OrnamentGenerator.generate(profile, shape, branches, colors);
      const lighting = G.LightingGenerator.generate(profile, shape, colors);
      const atmosphere = G.AtmosphereGenerator.generate(profile, shape, colors);
      this.generated = { shape, branches, sprigs, ornaments, lighting, atmosphere };

      this._buildTrunk(profile, shape);
      this._buildBranches(profile, shape, branches);
      this._buildFoliage(profile, shape, sprigs);
      this._buildRibbons(profile, shape, lighting);
      this._buildOrnaments(profile, shape, ornaments);
      this._buildSeals(profile, shape, ornaments.seals);
      this._buildHeroCompanion(profile, shape);
      this._buildPoints(shape, lighting, atmosphere);
      this._buildRings(shape, atmosphere);
      this._buildFloaters(profile, shape);
      this._buildTopper(profile, shape);
      this.refs.pickables = (this.refs.answerCharms || []).concat(this.refs.seals || []);
      if (this.refs.heroCompanion) this.refs.pickables.push(this.refs.heroCompanion.group);
      this.refs.pickables.forEach(group => { group.userData.pickRoot = true; });
      this._applyGrowthImmediate(0);
    }

    _applyGrowthImmediate(g) {
      this._applyGrowth(g, 0, true);
    }

    async show(profile, options) {
      options = options || {};
      await this.prepare(profile);
      this._initRenderer();
      this.currentProfile = profile;
      this.profileKey = profile.signature || profile.answers.map(a => a.id).join('.');
      this._setLayout(options.layoutFn || this.layoutFn);
      this._buildScene(profile);
      this.resize();
      const duration = options.duration || (this.tier === 'low' ? 3900 : 4700);
      this.growthDuration = duration;
      this.growthStart = performance.now() + (options.delay || 0);
      this.growing = options.grow !== false;
      this.complete = !this.growing;
      this.interactive = false;
      this.mode = this.growing ? 'grow' : 'final';
      this.visible = true; this.markActive(true);
      this.yaw = -0.68; this.targetYaw = -0.30; this.pitch = 0.04; this.targetPitch = 0.05; this.zoom = 1; this.targetZoom = 1; this.lastInteraction = 0;
      this.wishPulse = 0; this._tapDown = null;
      this.growthTime = this.growing ? 0 : duration;
      this.canvas.style.opacity = this.growing ? '0' : '1';
      this.canvas.style.pointerEvents = 'none';
      this._applyGrowth(this.growing ? 0 : 1, 0, true);
      this._render(this.growing ? 0 : 3.4, false);
      return this;
    }

    markActive(active) {
      this.active = active;
      document.documentElement.classList.toggle('tree3d-active', active);
    }

    finishGrowth() {
      if (!this.visible) return;
      this.growing = false; this.complete = true; this.growthTime = this.growthDuration; this.mode = 'final';
      this.canvas.style.opacity = '1';
      this._applyGrowth(1, this.elapsed, true);
      this._render(this.elapsed, true);
    }

    setInteractive(on) {
      this.interactive = !!on;
      this.canvas.style.pointerEvents = on ? 'auto' : 'none';
      this.canvas.classList.toggle('is-interactive', !!on);
      if (!on) { this.pointers.clear(); this.dragPointer = null; this.canvas.classList.remove('is-dragging'); }
    }

    hide() {
      this.visible = false; this.growing = false; this.interactive = false; this.mode = 'hidden';
      this.canvas.style.opacity = '0'; this.canvas.style.pointerEvents = 'none'; this.canvas.classList.remove('is-interactive', 'is-dragging');
      this.pointers.clear(); this.dragPointer = null;
      this._tapDown = null; this.wishPulse = 0;
    }

    clear() {
      this.hide(); this._clearScene(); this.currentProfile = null; this.profileKey = '';
    }

    _applyGrowth(g, time, force) {
      if (!this.refs || !this.shape) return;
      g = clamp(g, 0, 1);
      const shape = this.shape, refs = this.refs;
      const m4 = this._tmpM || (this._tmpM = new T.Matrix4());
      const q = this._tmpQ || (this._tmpQ = new T.Quaternion());
      const pos = this._tmpP || (this._tmpP = new T.Vector3());
      const sc = this._tmpS || (this._tmpS = new T.Vector3());
      const zero = this._zeroM || (this._zeroM = new T.Matrix4().makeScale(0, 0, 0));

      const trunkP = easeOutCubic(clamp(g / 0.16, 0, 1));
      refs.trunk.scale.set(0.32 + 0.68 * trunkP, Math.max(0.001, trunkP), 0.32 + 0.68 * trunkP);

      // Branches grow segment by segment along their own curves.
      let branchChanged = false;
      this.generated.branches.all.forEach(branch => {
        const p = clamp((g - branch.start) / branch.dur, 0, 1);
        branch._segments.forEach(seg => {
          const local = clamp(p * seg.parts - seg.part, 0, 1);
          const last = seg.branch._lastP;
          if (!force && last === p) return;
          const e = easeOutCubic(local);
          if (e <= 0) m4.copy(zero);
          else { q.copy(seg.quat); pos.copy(seg.pos); sc.set(seg.scale.x * (0.32 + 0.68 * e), Math.max(0.001, seg.scale.y * e), seg.scale.z * (0.32 + 0.68 * e)); m4.compose(pos, q, sc); }
          const idx = seg._meshIndex;
          if (idx != null) refs.branchMesh.setMatrixAt(idx, m4);
        });
        if (branch._lastP !== p) { branch._lastP = p; branchChanged = true; }
      });
      if (branchChanged || force) refs.branchMesh.instanceMatrix.needsUpdate = true;

      // Sprigs unfurl with elastic scale as their parent branch comes into range.
      let foliageChanged = false;
      refs.sprigs.forEach(sp => {
        const p = clamp((g - sp.start) / sp.dur, 0, 1);
        if (!force && Math.abs(p - sp.lastP) < 0.0001) return;
        sp.lastP = p; foliageChanged = true;
        if (p <= 0) m4.copy(zero);
        else {
          const e = easeOutCubic(p), pop = p < 0.72 ? lerp(0.18, 1, easeOutBack(p / 0.72)) : 1;
          q.copy(sp.quat); pos.copy(sp.pos); sc.set(sp.scale.x * pop, sp.scale.y * Math.max(0.04, e) * pop, sp.scale.z * pop); m4.compose(pos, q, sc);
        }
        refs.foliageMesh.setMatrixAt(sp._idx == null ? 0 : sp._idx, m4);
      });
      if (foliageChanged || force) refs.foliageMesh.instanceMatrix.needsUpdate = true;

      if (refs.shards) {
        let changed = false;
        refs.shards.forEach((s, i) => {
          const p = clamp((g - s.start) / s.dur, 0, 1);
          if (!force && Math.abs(p - s.lastP) < 0.0001) return;
          s.lastP = p; changed = true;
          if (p <= 0) m4.copy(zero); else { const e = easeOutBack(p); q.copy(s.quat); sc.copy(s.scale).multiplyScalar(e); m4.compose(s.pos, q, sc); }
          refs.shardMesh.setMatrixAt(i, m4);
        });
        if (changed || force) refs.shardMesh.instanceMatrix.needsUpdate = true;
      }

      // Ribbon tubes reveal by draw range; pearl chains reveal by instance count.
      refs.ribbons.forEach(r => {
        const p = easeInOut(clamp((g - r.start) / r.dur, 0, 1));
        r.mesh.geometry.setDrawRange(0, Math.floor(r.total * p));
        if (r.beads) r.beads.count = Math.floor(r.beadCount * p);
      });

      // Baubles and special medallions fly in after their branches exist.
      refs.baubleGroups.forEach(group => {
        group.list.forEach(o => {
          const p = clamp((g - o.start) / o.dur, 0, 1);
          if (p <= 0) { group.mesh.setMatrixAt(o._instance, group.zero); return; }
          const e = easeOutCubic(p), pop = Math.min(1.16, easeOutBack(p));
          pos.copy(o._flyFrom).lerp(o.pos, e).addScaledVector(o.normal, Math.sin(Math.PI * p) * 0.13);
          q.setFromUnitVectors(V3(0, 1, 0), o.normal);
          sc.copy(o.scaleDir || (o.scaleDir = V3(o.radius, o.radius, o.radius))).multiplyScalar(pop || 0.001);
          if (o.kind === 'drop') sc.y *= 1.14; else if (o.kind === 'facet') { sc.x *= 1.06; sc.y *= 1.08; }
          m4.compose(pos, q, sc); group.mesh.setMatrixAt(o._instance, m4);
        });
        group.mesh.instanceMatrix.needsUpdate = true;
      });

      refs.answerCharms.forEach(group => {
        const u = group.userData, rec = u.rec, p = clamp((g - rec.start) / rec.dur, 0, 1);
        if (p <= 0) { group.scale.setScalar(0.001); group.position.copy(u.flyFrom); return; }
        const e = easeOutCubic(p), pop = Math.min(1.18, easeOutBack(p));
        const excite = Math.min(1, u.excite || 0);
        const orbit = V3(Math.cos(rec.seed * TAU + (1 - e) * 2.2), 0.22, Math.sin(rec.seed * TAU + (1 - e) * 2.2)).multiplyScalar((1 - e) * 0.75);
        group.position.copy(u.flyFrom).lerp(u.basePos, e).add(orbit);
        group.position.y += Math.sin(time * 1.15 + rec.phase) * 0.027 * e;
        if (excite > 0 && rec.normal) group.position.addScaledVector(rec.normal, Math.sin(excite * Math.PI) * 0.12);
        q.copy(u.baseQuat);
        q.multiply(new T.Quaternion().setFromAxisAngle(V3(0, 0, 1), u.baseRoll + Math.sin(time * 0.85 + rec.phase) * 0.07 + (1 - e) * TAU * 0.34 + excite * 0.10 * Math.sin(time * 12 + rec.phase)));
        group.quaternion.copy(q);
        group.scale.setScalar(Math.max(0.001, pop * (1 + excite * 0.16)));
        if (u.charm && u.charm.userData.tick && p > 0) u.charm.userData.tick(time + rec.phase * 0.13, excite);
        if (u.halo) u.halo.material.opacity = 0.24 + Math.sin(time * 1.3 + rec.phase) * 0.035 + excite * 0.20;
      });

      // The five answer seals orbit around the finished tree as persistent memories of the choices.
      if (refs.seals) refs.seals.forEach((group, i) => {
        const u = group.userData, rec = u.rec, p = clamp((g - rec.start) / rec.dur, 0, 1);
        if (p <= 0) { group.scale.setScalar(0.001); return; }
        const e = easeOutCubic(p), pop = Math.min(1.12, easeOutBack(p));
        const excite = Math.min(1, u.excite || 0);
        const angle = rec.orbitAngle + time * (0.18 + i * 0.018) * (i % 2 ? 1 : 0.84);
        const target = V3(Math.cos(angle) * rec.orbitRadius, rec.orbitY + Math.sin(time * 1.08 + rec.phase) * 0.075, Math.sin(angle) * rec.orbitRadius);
        group.position.copy(u.from).lerp(target, e);
        group.scale.setScalar(Math.max(0.001, pop * (1 + excite * 0.16)));
        if (u.charm && u.charm.userData.tick && p > 0) u.charm.userData.tick(time + rec.phase * 0.13 + i * 0.8, excite);
        if (u.halo) u.halo.material.opacity = 0.23 + Math.sin(time * 1.3 + rec.phase) * 0.035 + excite * 0.20;
      });
      this._poseHero(time, g);

      // Lights and dust share a GPU shader driven by growth and clock uniforms.
      const lightReveal = clamp((g - 0.64) / 0.24, 0, 1);
      refs.lightPoints.material.uniforms.uReveal.value = lightReveal;
      refs.lightPoints.material.uniforms.uTime.value = time;
      refs.lightPoints.material.uniforms.uPixelRatio.value = this.dpr;
      refs.dustPoints.material.uniforms.uReveal.value = clamp((g - 0.62) / 0.30, 0, 1);
      refs.dustPoints.material.uniforms.uTime.value = time;
      refs.dustPoints.material.uniforms.uPixelRatio.value = this.dpr;
      const wishBoost = this.recording ? this.recordWish : (this.wishPulse || 0);
      refs.lightPoints.material.uniforms.uBoost.value = wishBoost;
      refs.dustPoints.material.uniforms.uBoost.value = wishBoost * 0.55;

      refs.orbitRings.forEach((ring, i) => {
        const p = easeOutCubic(clamp((g - ring.data.start) / 0.17, 0, 1));
        ring.mesh.scale.setScalar(Math.max(0.001, p)); ring.mat.opacity = ring.data.alpha * p;
        ring.mesh.rotation.y = time * ring.data.speed; ring.mesh.rotation.x = ring.data.tiltX + Math.sin(time * 0.23 + i) * 0.08;
      });

      if (refs.floaters) refs.floaters.forEach((f, i) => {
        const p = easeOutBack(clamp((g - f.start) / 0.12, 0, 1));
        f.mesh.scale.setScalar(Math.max(0.001, f.baseScale * p));
        f.mesh.position.copy(f.base); f.mesh.position.y += Math.sin(time * f.speed + f.phase) * 0.12;
        f.mesh.rotation.x = time * 0.24 + f.phase; f.mesh.rotation.y = time * 0.32 + i;
      });

      const topP = clamp((g - 0.84) / 0.135, 0, 1);
      const top = refs.topper;
      if (top) {
        const e = easeOutBack(topP), pulse = 1 + Math.sin(time * 2.2) * 0.035;
        top.group.position.copy(top.basePos); top.group.position.y += Math.sin(time * 1.15) * 0.035 * topP;
        const wishScale = 1 + wishBoost * 0.24;
        top.group.scale.setScalar(Math.max(0.001, e * pulse * wishScale)); top.spin.rotation.y = time * 0.36 + Math.sin(time * 0.52) * 0.16;
        top.halo.material.opacity = Math.min(1, (0.42 + 0.12 * Math.sin(time * 1.8) + wishBoost * 0.25) * topP);
        top.point.intensity = 28 * topP * (0.84 + 0.16 * Math.sin(time * 1.8)) * (1 + wishBoost * 1.1);
        if (top.art && top.art.userData.tick) top.art.userData.tick(time, Math.min(1, wishBoost));
      }

      if (refs.ground) {
        const gp = easeOutCubic(clamp(g / 0.22, 0, 1));
        refs.ground.halo.material.opacity = 0.60 * gp; refs.ground.ring.material.opacity = 0.26 * gp; refs.ground.ring.rotation.z = time * 0.045;
      }
      refs.lights.forEach(l => { l.node.intensity = l.base * (0.54 + 0.46 * easeOutCubic(clamp((g - 0.16) / 0.72, 0, 1))) * (0.94 + 0.06 * Math.sin(time * 0.75 + l.phase)) * (1 + wishBoost * 0.42); });

      // Camera pulls back as the tree grows, then hands control to the viewer.
      const cameraGrow = easeInOut(clamp((g - 0.04) / 0.84, 0, 1));
      this._cameraGrow = cameraGrow;
    }

    _updateDust(time, g) {
      if (!this.refs || !this.refs.dustPoints) return;
      const arr = this.refs.dustPoints.points.geometry.attributes.position;
      const list = this.refs.dustPoints.list, reveal = clamp((g - 0.62) / 0.30, 0, 1);
      for (let i = 0; i < list.length; i++) {
        const d = list[i], a = d.angle + time * d.speed;
        const radius = d.orbitRadius * (0.92 + 0.08 * reveal) + Math.sin(time * 0.45 + d.phase) * 0.08;
        arr.setXYZ(i, Math.cos(a) * radius, d.baseY + Math.sin(time * 0.62 + d.phase) * 0.13, Math.sin(a) * radius);
      }
      arr.needsUpdate = true;
    }

    _cameraSetup(layout, yaw, pitch, zoom, time, growthT) {
      const shape = this.shape;
      const aspect = layout.w / layout.h;
      const fov = 32, tanV = Math.tan(fov * Math.PI / 360), tanH = tanV * aspect;
      const halfH = shape.height * 0.50 + 0.98;
      const halfW = shape.radius * 1.68 + 0.22;
      const needH = halfH / tanV;
      const needW = halfW / Math.max(0.18, tanH);
      const fullDist = Math.max(needH, needW) * 1.04;
      const wideBonus = aspect > 1.05 ? 0.94 : 1;
      const grow = growthT == null ? 1 : clamp(growthT, 0, 1);
      const camGrow = easeInOut(clamp((grow - 0.05) / 0.82, 0, 1));
      const targetY = lerp(shape.height * 0.19, shape.height * 0.50 + 0.27, camGrow);
      const dist = fullDist * wideBonus * lerp(0.74, 1.0, camGrow) / zoom;
      this.camera.aspect = aspect;
      this.camera.fov = fov;
      this.camera.position.set(0.12 * Math.sin(time * 0.15), targetY + 0.35 + pitch * 3.4, dist);
      this.camera.lookAt(0, targetY, 0);
      this.camera.updateProjectionMatrix();
    }

    _render(time, finalMode, exportLayout) {
      if (!this.renderer || !this.scene || !this.visible) return;
      this.resize();
      const layout = exportLayout || this._layout();
      const g = (this.mode === 'preview' && this.previewGrowth != null) ? clamp(this.previewGrowth, 0, 1) : (this.growing ? clamp(this.growthTime / this.growthDuration, 0, 1) : 1);
      const yaw = finalMode ? this.yaw : lerp(-0.78, this.targetYaw, easeInOut(clamp((g - 0.02) / 0.90, 0, 1)));
      if (this.treePivot) this.treePivot.rotation.y = yaw;
      this._cameraSetup(layout, yaw, finalMode ? this.pitch : 0.04, finalMode ? this.zoom : 1, time, g);
      this._updateDust(time, g);
      this._applyDynamicUnlit(time, g);

      const r = this.renderer, w = this.width, h = this.height;
      r.setScissorTest(false);
      r.setViewport(0, 0, w, h);
      r.setScissor(0, 0, w, h);
      r.clear(true, true, true);
      r.setViewport(layout.x, h - layout.y - layout.h, layout.w, layout.h);
      r.setScissor(layout.x, h - layout.y - layout.h, layout.w, layout.h);
      r.setScissorTest(true);
      r.render(this.scene, this.camera);
      r.setScissorTest(false);
    }

    _applyDynamicUnlit(time, g) {
      // Seal medallions billboard toward the camera while retaining their orbit around the tree.
      if (this.refs.seals) {
        this.refs.seals.forEach((group, i) => {
          if (group.scale.x <= 0.01) return;
          const gp = group.position;
          // LookAt a point slightly offset so the medallions feel hand-placed rather than mechanical.
          group.lookAt(this.camera.position.x + Math.sin(i * 1.9 + time * 0.3) * 0.42, this.camera.position.y + Math.cos(i * 1.3) * 0.18, this.camera.position.z);
          group.rotateZ(Math.sin(time * 0.68 + i * 1.2) * 0.08);
        });
      }
    }

    beginRecording(width, height, layout) {
      if (!this.renderer || !this.visible) throw new Error('3D tree is not ready');
      this.finishGrowth();
      this.recordingState = {
        width: this.width, height: this.height, dpr: this.dpr, layoutFn: this.layoutFn,
        yaw: this.yaw, targetYaw: this.targetYaw, pitch: this.pitch, targetPitch: this.targetPitch,
        zoom: this.zoom, targetZoom: this.targetZoom, interactive: this.interactive, elapsed: this.elapsed, wishPulse: this.wishPulse,
        canvasOpacity: this.canvas.style.opacity, canvasPointer: this.canvas.style.pointerEvents
      };
      this.recording = true; this.recordingLayout = { x: layout.x, y: layout.y, w: layout.w, h: layout.h };
      this.wishPulse = 0;
      this.dpr = 1; this.width = width; this.height = height;
      this.renderer.setPixelRatio(1); this.renderer.setSize(width, height, false);
      this.interactive = false; this.canvas.style.pointerEvents = 'none'; this.canvas.classList.remove('is-interactive', 'is-dragging');
      return this.canvas;
    }

    renderRecordingFrame(elapsed, time, options) {
      if (!this.recording || !this.renderer) return;
      options = options || {};
      if (options.loop) {
        const duration = options.duration || 4.5;
        const progress = clamp(elapsed / duration, 0, 1), angle = progress * TAU;
        this.elapsed = time; this.mode = 'final';
        this.yaw = -0.50 + Math.sin(angle) * 0.22 + Math.sin(angle * 2) * 0.025;
        this.pitch = 0.052 + Math.sin(angle * 2) * 0.018;
        this.zoom = 1 + Math.sin(angle * 2) * 0.014;
        this.recordWish = Math.exp(-Math.pow((elapsed - duration * 0.52) / (duration * 0.105), 2));
        this._applyGrowth(1, time, false);
        this._render(time, true, this.recordingLayout);
        return;
      }
      const yawStart = options.yawStart == null ? -0.60 : options.yawStart;
      const yawSpeed = options.yawSpeed == null ? 0.132 : options.yawSpeed;
      this.elapsed = time; this.mode = 'final'; this.yaw = yawStart + elapsed * yawSpeed + Math.sin(elapsed * 0.55) * 0.055;
      this.pitch = 0.052 + Math.sin(elapsed * 0.72) * 0.018;
      this.zoom = 1 + Math.sin(elapsed * 0.82) * 0.014;
      this.recordWish = Math.exp(-Math.pow((elapsed - 3.05) / 0.44, 2));
      this._applyGrowth(1, time, false);
      this._render(time, true, this.recordingLayout);
    }

    endRecording() {
      if (!this.recording) return;
      const st = this.recordingState;
      this.recording = false; this.recordingLayout = null; this.recordingState = null; this.recordWish = 0;
      if (st) {
        this.width = st.width; this.height = st.height; this.dpr = st.dpr; this.layoutFn = st.layoutFn;
        this.renderer.setPixelRatio(st.dpr); this.renderer.setSize(st.width, st.height, false);
        this.yaw = st.yaw; this.targetYaw = st.targetYaw; this.pitch = st.pitch; this.targetPitch = st.targetPitch;
        this.zoom = st.zoom; this.targetZoom = st.targetZoom; this.elapsed = st.elapsed; this.mode = 'final'; this.wishPulse = st.wishPulse || 0;
        this.canvas.style.opacity = st.canvasOpacity || '1';
        this.setInteractive(st.interactive);
        if (this.refs && this.refs.lightPoints) { this.refs.lightPoints.material.uniforms.uPixelRatio.value = this.dpr; this.refs.dustPoints.material.uniforms.uPixelRatio.value = this.dpr; }
        this._applyGrowth(1, this.elapsed, true);
        this._render(this.elapsed, true);
      }
    }

    _answerAt(clientX, clientY) {
      if (!this.refs || !this.refs.pickables || !this.camera) return null;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      this._answerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      this._answerRay.setFromCamera(this._answerNdc, this.camera);
      const hits = this._answerRay.intersectObjects(this.refs.pickables, true);
      for (const hit of hits) {
        if (hit.object.isSprite) continue;
        let node = hit.object;
        while (node && !node.userData.pickRoot) node = node.parent;
        if (node && node.userData.rec && node.scale.x > 0.05) return node;
      }
      return null;
    }

    _pickAnswerAt(clientX, clientY) {
      const root = this._answerAt(clientX, clientY);
      if (!root) return false;
      root.userData.excite = 1;
      this.triggerWish();
      try { if (this.onAnswerPick) this.onAnswerPick(root.userData.rec); } catch (_) {}
      return true;
    }

    triggerWish() {
      this.wishPulse = Math.max(this.wishPulse || 0, 1);
      return this.wishPulse;
    }

    _bindControls() {
      const c = this.canvas;
      c.addEventListener('pointerdown', e => {
        if (!this.interactive) return;
        e.preventDefault();
        c.setPointerCapture && c.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        this.dragPointer = e.pointerId; this.lastInteraction = performance.now();
        c.classList.add('is-dragging');
        if (this.pointers.size === 1) this._tapDown = { id: e.pointerId, x: e.clientX, y: e.clientY, time: performance.now() };
        else this._tapDown = null;
        if (this.pointers.size === 2) { const p = Array.from(this.pointers.values()); this.pinchDistance = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
      });
      c.addEventListener('pointermove', e => {
        if (!this.interactive || !this.pointers.has(e.pointerId)) return;
        const prev = this.pointers.get(e.pointerId);
        const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        prev.x = e.clientX; prev.y = e.clientY; this.lastInteraction = performance.now();
        if (this._tapDown && (this.pointers.size > 1 || Math.hypot(e.clientX - this._tapDown.x, e.clientY - this._tapDown.y) > 6)) this._tapDown = null;
        if (this.pointers.size === 1) {
          this.targetYaw += dx * 0.0062;
          this.targetPitch = clamp(this.targetPitch - dy * 0.0023, -0.13, 0.32);
        } else if (this.pointers.size === 2) {
          const p = Array.from(this.pointers.values()), dist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
          if (this.pinchDistance > 0 && dist > 0) this.targetZoom = clamp(this.targetZoom * (dist / this.pinchDistance), 0.82, 1.24);
          this.pinchDistance = dist; this.targetYaw += dx * 0.0022;
        }
      });
      const up = e => {
        if (!this.pointers.has(e.pointerId)) return;
        const tap = this._tapDown && this._tapDown.id === e.pointerId ? this._tapDown : null;
        if (tap) this._tapDown = null;
        this.pointers.delete(e.pointerId); this.lastInteraction = performance.now();
        if (!this.pointers.size) { this.dragPointer = null; c.classList.remove('is-dragging'); }
        else this.pinchDistance = 0;
        if (tap && e.type === 'pointerup' && performance.now() - tap.time < 750 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <= 7) {
          if (!this._pickAnswerAt(e.clientX, e.clientY)) this.triggerWish();
        }
      };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
      c.addEventListener('wheel', e => {
        if (!this.interactive) return;
        e.preventDefault(); this.lastInteraction = performance.now();
        this.targetZoom = clamp(this.targetZoom * Math.exp(-e.deltaY * 0.001), 0.82, 1.24);
      }, { passive: false });
      c.addEventListener('dblclick', () => {
        if (!this.interactive) return;
        this.targetYaw = -0.30; this.targetPitch = 0.05; this.targetZoom = 1; this.lastInteraction = performance.now();
      });
    }

    _frame(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
      this.lastNow = now; this.elapsed += dt;
      if (!this.recording) {
        if (this.wishPulse > 0) this.wishPulse = Math.max(0, this.wishPulse - dt * 1.55);
        if (this.refs && this.refs.pickables) this.refs.pickables.forEach(root => { if (root.userData.excite > 0) root.userData.excite = Math.max(0, root.userData.excite - dt * 1.18); });
      }
      if (this.recording) { requestAnimationFrame(this._frame); return; }
      if (this.visible && this.renderer && this.scene) {
        const gBefore = this.growing ? clamp(this.growthTime / this.growthDuration, 0, 1) : 1;
        if (this.growing) {
          const raw = (now - this.growthStart) / this.growthDuration;
          if (raw >= 0) {
            this.growthTime = clamp(raw, 0, 1) * this.growthDuration;
            const g = clamp(raw, 0, 1);
            this._applyGrowth(g, this.elapsed, false);
            const fade = clamp((raw - 0.035) / 0.07, 0, 1);
            this.canvas.style.opacity = String(fade);
            if (raw >= 1) { this.growing = false; this.complete = true; this.mode = 'final'; this.growthTime = this.growthDuration; this.canvas.style.opacity = '1'; this._applyGrowth(1, this.elapsed, true); }
          }
        } else if (this.mode === 'final') {
          if (this.interactive && performance.now() - this.lastInteraction > 1700 && !this.pointers.size) this.targetYaw += dt * 0.105;
          const k = 1 - Math.exp(-dt * 8.5);
          this.yaw += (this.targetYaw - this.yaw) * k; this.pitch += (this.targetPitch - this.pitch) * k; this.zoom += (this.targetZoom - this.zoom) * k;
          this._applyGrowth(1, this.elapsed, false);
        }
        this._render(this.elapsed, !this.growing && this.mode === 'final');
      }
      requestAnimationFrame(this._frame);
    }

    async renderExportSnapshot(profile) {
      if (!this.renderer || !this.currentProfile || this.profileKey !== (profile.signature || profile.answers.map(a => a.id).join('.'))) {
        await this.show(profile, { grow: false });
      }
      this.finishGrowth();
      const r = this.renderer, oldW = this.width, oldH = this.height, oldDpr = this.dpr;
      const oldState = { yaw: this.yaw, pitch: this.pitch, zoom: this.zoom, time: this.elapsed };
      const exportW = 1080, exportH = 1440;
      // Render at final card resolution into the transparent WebGL canvas, copy it synchronously, then restore.
      const layout = { x: 118, y: 55, w: 844, h: 946 };
      const prevRatio = r.getPixelRatio();
      r.setPixelRatio(1); r.setSize(exportW, exportH, false);
      this.width = exportW; this.height = exportH; this.dpr = 1;
      if (this.refs.lightPoints) { this.refs.lightPoints.material.uniforms.uPixelRatio.value = 1; this.refs.dustPoints.material.uniforms.uPixelRatio.value = 1; }
      this.treePivot.rotation.y = 0.31;
      const exportTime = 4.35;
      this._cameraSetup(layout, 0.31, 0.055, 1, exportTime, 1);
      this._applyGrowth(1, exportTime, true);
      this._updateDust(exportTime, 1);
      this._applyDynamicUnlit(exportTime, 1);
      r.setScissorTest(false); r.setViewport(0, 0, exportW, exportH); r.setScissor(0, 0, exportW, exportH); r.clear(true, true, true);
      r.setViewport(layout.x, exportH - layout.y - layout.h, layout.w, layout.h); r.setScissor(layout.x, exportH - layout.y - layout.h, layout.w, layout.h); r.setScissorTest(true);
      r.render(this.scene, this.camera); r.setScissorTest(false);

      const art = document.createElement('canvas'); art.width = exportW; art.height = exportH;
      const ctx = art.getContext('2d');
      window.SnowTree.paintExportBackground(ctx, profile);
      const pal = profile.palette;
      const halo = ctx.createRadialGradient(540, 545, 50, 540, 545, 430);
      halo.addColorStop(0, this._rgba(pal.light[1], 0.20)); halo.addColorStop(0.48, this._rgba(pal.aura[0], 0.18)); halo.addColorStop(1, this._rgba(pal.aura[0], 0));
      ctx.fillStyle = halo; ctx.fillRect(40, 70, 1000, 970);
      ctx.drawImage(r.domElement, 0, 0, exportW, exportH);
      this._composeExportText(ctx, profile);

      // Restore the live canvas before the browser paints again.
      r.setPixelRatio(prevRatio); r.setSize(oldW, oldH, false); this.width = oldW; this.height = oldH; this.dpr = oldDpr;
      if (this.refs.lightPoints) { this.refs.lightPoints.material.uniforms.uPixelRatio.value = oldDpr; this.refs.dustPoints.material.uniforms.uPixelRatio.value = oldDpr; }
      this.yaw = oldState.yaw;
      this._render(oldState.time, this.mode === 'final');

      return await new Promise(resolve => {
        if (art.toBlob) art.toBlob(blob => resolve({ blob, dataUrl: art.toDataURL('image/png') }), 'image/png', 1);
        else resolve({ blob: null, dataUrl: art.toDataURL('image/png') });
      });
    }

    _rgba(hex, a) {
      const clean = String(hex || '#ffffff').replace('#', '');
      const n = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }

    _composeExportText(ctx, profile) {
      const pal = profile.palette, ST = window.SnowTree;
      const fade = ctx.createLinearGradient(0, 960, 0, 1130);
      fade.addColorStop(0, 'rgba(5,10,24,0)'); fade.addColorStop(0.55, 'rgba(5,10,24,.82)'); fade.addColorStop(1, 'rgba(5,10,24,.98)');
      ctx.fillStyle = fade; ctx.fillRect(0, 950, 1080, 210);
      ctx.fillStyle = 'rgba(5,10,24,.96)'; ctx.fillRect(0, 1100, 1080, 340);
      ctx.save(); ctx.textBaseline = 'alphabetic';
      ST.drawSparkStar(ctx, 76, 72, 13, 4.5, 4, pal.accents[0]);
      ctx.fillStyle = 'rgba(241,250,255,.94)'; ctx.font = '600 23px Georgia, "Times New Roman", serif'; ST.drawSpacedText(ctx, 'SNOW INTO TREE', 105, 80, 4.5, 'left');
      ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(222,240,252,.68)'; ctx.font = '500 22px "Noto Serif SC", "Songti SC", "STSong", serif'; ctx.fillText('雪落成树 · 冬日限定', 1012, 79);
      ctx.restore();
      ctx.textAlign = 'center'; ctx.fillStyle = this._rgba(pal.accents[0], 0.94); ctx.font = '600 20px Georgia, serif';
      ST.drawSpacedText(ctx, `TREE NO. ${profile.serial}  ·  ${profile.answers[4].label}`, 540, 1086, 3.5, 'center');
      const family = '"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif';
      const wrappedTitle = `「${profile.title}」`;
      const titleSize = ST.fitText(ctx, wrappedTitle, 940, 62, 40, family, 800);
      ctx.font = `800 ${titleSize}px ${family}`;
      const tg = ctx.createLinearGradient(120, 0, 960, 0); tg.addColorStop(0, this._mix(pal.accents[0], '#ffffff', 0.55)); tg.addColorStop(0.5, '#ffffff'); tg.addColorStop(1, this._mix(pal.accents[1], '#ffffff', 0.55));
      ctx.fillStyle = tg; ctx.shadowColor = this._rgba(pal.accents[0], 0.35); ctx.shadowBlur = 20; ctx.fillText(wrappedTitle, 540, 1172); ctx.shadowBlur = 0;
      const lg = ctx.createLinearGradient(190, 0, 890, 0); lg.addColorStop(0, this._rgba(pal.accents[0], 0)); lg.addColorStop(0.5, this._rgba(pal.accents[0], 0.8)); lg.addColorStop(1, this._rgba(pal.accents[0], 0));
      ctx.strokeStyle = lg; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(190, 1202); ctx.lineTo(890, 1202); ctx.stroke();
      ctx.font = '400 27px "Noto Serif SC", "Songti SC", "STSong", serif'; ctx.fillStyle = 'rgba(233,244,252,.90)';
      const lines = ST.wrapLines(ctx, profile.blessing, 850), lineH = 45, startY = 1256 - Math.max(0, lines.length - 2) * 10;
      lines.slice(0, 3).forEach((line, i) => ctx.fillText(line, 540, startY + i * lineH));
      ctx.strokeStyle = 'rgba(208,232,247,.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(72, 1358); ctx.lineTo(1008, 1358); ctx.stroke();
      ctx.textAlign = 'left'; ctx.font = '600 18px Georgia, serif'; ctx.fillStyle = 'rgba(229,244,252,.72)'; ST.drawSpacedText(ctx, 'YOU CHOOSE · IT GROWS', 72, 1394, 3.2, 'left');
      ctx.textAlign = 'right'; ctx.font = '500 18px "Noto Serif SC", "Songti SC", "STSong", serif'; ctx.fillStyle = 'rgba(229,244,252,.66)'; ctx.fillText(`${profile.answers[3].label} · ${profile.answers[2].label}`, 1008, 1394);
      pal.accents.slice(0, 5).forEach((c, i) => { ctx.fillStyle = c; ctx.globalAlpha = 0.9 - i * 0.09; ctx.beginPath(); ctx.arc(498 + i * 12, 1388, 3.2, 0, TAU); ctx.fill(); }); ctx.globalAlpha = 1;
    }

    _mix(a, b, t) {
      const ca = new T.Color(a), cb = new T.Color(b); ca.lerp(cb, t); return '#' + ca.getHexString();
    }

    async exportArtwork(profile) {
      return this.renderExportSnapshot(profile);
    }
  }

  // Give every generated record its stable instance slot before animation starts.
  const originalBuildScene = ThreeTreeRenderer.prototype._buildScene;
  ThreeTreeRenderer.prototype._buildScene = function (profile) {
    originalBuildScene.call(this, profile);
    if (!this.refs) return;
    let bi = 0;
    this.generated.branches.all.forEach(branch => branch._segments.forEach(seg => { seg._meshIndex = bi++; }));
    this.refs.sprigs.forEach((sp, i) => { sp._idx = i; });
  };

  window.SnowThreeTree = new ThreeTreeRenderer();
})();
