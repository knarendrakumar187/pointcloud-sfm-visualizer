/**
 * Core Three.js Visualizer
 * Handles WebGL rendering, scene management, controls
 */
class Visualizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.pointCloud = null;
    this.cameraGroup = null;
    this.gridHelper = null;
    this.axesHelper = null;
    this.autoRotate = false;
    this.colorMode = 'rgb';
    this.originalColors = null;
    this.originalPositions = null;
    this.frameCount = 0;
    this.lastFpsTime = performance.now();
    this.fps = 0;
    this.renderTime = 0;
    this.onStatsUpdate = null;
    this._init();
  }

  _init() {
    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
    this.renderer.setClearColor(0x09090f, 1);

    // Scene
    this.scene = new THREE.Scene();

    // Camera
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.001, 2000);
    this.camera.position.set(8, 4, 12);
    this.camera.lookAt(0, 0, 0);

    // Orbit Controls (manual implementation)
    this._initControls();

    // Grid
    this.gridHelper = new THREE.GridHelper(30, 30, 0x1a1a2e, 0x1a1a2e);
    this.scene.add(this.gridHelper);

    // Ambient light (subtle)
    this.scene.add(new THREE.AmbientLight(0x404060, 0.5));

    // Resize
    window.addEventListener('resize', () => this._onResize());

    // Start loop
    this._animate();
  }

  _initControls() {
    // Simple orbit controls without external library
    const canvas = this.canvas;
    let isOrbit = false, isPan = false;
    let lastX = 0, lastY = 0;
    let theta = 0.4, phi = 1.1, radius = 15;
    let target = new THREE.Vector3(0, 0, 0);

    const updateCamera = () => {
      const sinPhi = Math.sin(phi), cosPhi = Math.cos(phi);
      const sinTheta = Math.sin(theta), cosTheta = Math.cos(theta);
      this.camera.position.set(
        target.x + radius * sinPhi * cosTheta,
        target.y + radius * cosPhi,
        target.z + radius * sinPhi * sinTheta
      );
      this.camera.lookAt(target);
    };
    updateCamera();

    this._cameraState = { theta, phi, radius, target, updateCamera };

    canvas.addEventListener('mousedown', e => {
      if (e.button === 0) isOrbit = true;
      if (e.button === 2) isPan = true;
      lastX = e.clientX; lastY = e.clientY;
    });

    canvas.addEventListener('contextmenu', e => e.preventDefault());

    window.addEventListener('mouseup', () => { isOrbit = false; isPan = false; });

    window.addEventListener('mousemove', e => {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      if (!dx && !dy) return;

      if (isOrbit) {
        this._cameraState.theta -= dx * 0.005;
        this._cameraState.phi = Math.max(0.05, Math.min(Math.PI - 0.05, this._cameraState.phi + dy * 0.005));
        this._cameraState.updateCamera();
      }
      if (isPan) {
        const right = new THREE.Vector3();
        const up = new THREE.Vector3();
        this.camera.getWorldDirection(new THREE.Vector3());
        right.crossVectors(this.camera.getWorldDirection(new THREE.Vector3()), this.camera.up).normalize();
        up.copy(this.camera.up);
        const s = this._cameraState.radius * 0.001;
        this._cameraState.target.addScaledVector(right, -dx * s);
        this._cameraState.target.addScaledVector(up, dy * s);
        this._cameraState.updateCamera();
      }
    });

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      this._cameraState.radius = Math.max(0.5, Math.min(200, this._cameraState.radius * (1 + e.deltaY * 0.001)));
      this._cameraState.updateCamera();
    }, { passive: false });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const t0 = performance.now();

    if (this.autoRotate) {
      this._cameraState.theta += 0.003;
      this._cameraState.updateCamera();
    }

    this.renderer.render(this.scene, this.camera);
    this.renderTime = performance.now() - t0;

    // FPS
    this.frameCount++;
    const now = performance.now();
    if (now - this.lastFpsTime >= 500) {
      this.fps = Math.round(this.frameCount / ((now - this.lastFpsTime) / 1000));
      this.frameCount = 0;
      this.lastFpsTime = now;
      if (this.onStatsUpdate) this.onStatsUpdate(this.fps, this.renderTime);
    }
  }

  _onResize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  loadPointCloud(data) {
    // Remove old
    if (this.pointCloud) {
      this.scene.remove(this.pointCloud);
      this.pointCloud.geometry.dispose();
      this.pointCloud.material.dispose();
    }

    const { positions, colors, numVertices } = data;
    this.originalPositions = positions;
    this.originalColors = colors.slice();

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.04,
      vertexColors: true,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
    });

    this.pointCloud = new THREE.Points(geo, mat);
    this.scene.add(this.pointCloud);

    // Compute bounding box & center
    geo.computeBoundingBox();
    const box = geo.boundingBox;
    const center = new THREE.Vector3();
    box.getCenter(center);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);

    // Fit camera
    this._cameraState.target.copy(center);
    this._cameraState.radius = maxDim * 1.5;
    this._cameraState.phi = 1.1;
    this._cameraState.theta = 0.4;
    this._cameraState.updateCamera();

    return { box, center, size, numVertices };
  }

  loadCameras(cameras, frustumScale = 0.5) {
    if (this.cameraGroup) {
      this.scene.remove(this.cameraGroup);
    }
    this.cameraGroup = new THREE.Group();

    cameras.forEach((cam, i) => {
      const pos = cam.center || BundleParser.cameraCenter(cam);

      // Camera sphere marker
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
      );
      sphere.position.set(pos.x, pos.y, pos.z);
      sphere.userData = { camIndex: i, focal: cam.f };
      this.cameraGroup.add(sphere);

      // Frustum lines
      const frustum = this._buildFrustum(pos, cam, frustumScale);
      if (frustum) this.cameraGroup.add(frustum);
    });

    this.scene.add(this.cameraGroup);
  }

  _buildFrustum(pos, cam, scale) {
    const f = (cam.f || 800) * 0.001 * scale;
    const ar = 1.5;
    const hw = f * ar, hh = f;

    // Simple cone-like frustum: 4 lines from pos to corners
    const corners = [
      new THREE.Vector3(pos.x - hw, pos.y + hh, pos.z - f * 3),
      new THREE.Vector3(pos.x + hw, pos.y + hh, pos.z - f * 3),
      new THREE.Vector3(pos.x + hw, pos.y - hh, pos.z - f * 3),
      new THREE.Vector3(pos.x - hw, pos.y - hh, pos.z - f * 3),
    ];

    const mat = new THREE.LineBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.5 });
    const group = new THREE.Group();

    // 4 lines from apex to corners
    const apex = new THREE.Vector3(pos.x, pos.y, pos.z);
    corners.forEach(c => {
      const geo = new THREE.BufferGeometry().setFromPoints([apex, c]);
      group.add(new THREE.Line(geo, mat));
    });

    // Rectangle at image plane
    const rectGeo = new THREE.BufferGeometry().setFromPoints([
      corners[0], corners[1], corners[2], corners[3], corners[0]
    ]);
    group.add(new THREE.Line(rectGeo, mat));

    return group;
  }

  setPointSize(size) {
    if (this.pointCloud) this.pointCloud.material.size = size * 0.02;
  }

  setPointOpacity(opacity) {
    if (this.pointCloud) this.pointCloud.material.opacity = opacity;
  }

  setColorMode(mode) {
    this.colorMode = mode;
    if (!this.pointCloud || !this.originalPositions) return;
    const n = this.originalPositions.length / 3;
    const newColors = new Float32Array(n * 3);

    if (mode === 'rgb') {
      newColors.set(this.originalColors);
    } else if (mode === 'height') {
      // Find y range
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < n; i++) {
        const y = this.originalPositions[i * 3 + 1];
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const rangeY = maxY - minY || 1;
      for (let i = 0; i < n; i++) {
        const t = (this.originalPositions[i * 3 + 1] - minY) / rangeY;
        // Viridis-like: blue→green→yellow
        newColors[i * 3]     = Math.max(0, Math.min(1, t * 2 - 0.5));
        newColors[i * 3 + 1] = Math.max(0, Math.min(1, 1 - Math.abs(t - 0.5) * 2));
        newColors[i * 3 + 2] = Math.max(0, Math.min(1, 1 - t * 2 + 0.5));
      }
    } else if (mode === 'intensity') {
      // Distance from centroid
      let cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < n; i++) { cx += this.originalPositions[i*3]; cy += this.originalPositions[i*3+1]; cz += this.originalPositions[i*3+2]; }
      cx /= n; cy /= n; cz /= n;
      let maxD = 0;
      const dists = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const d = Math.sqrt((this.originalPositions[i*3]-cx)**2+(this.originalPositions[i*3+1]-cy)**2+(this.originalPositions[i*3+2]-cz)**2);
        dists[i] = d; if (d > maxD) maxD = d;
      }
      for (let i = 0; i < n; i++) {
        const t = 1 - dists[i] / maxD;
        newColors[i * 3]     = 0.1 + t * 0.5;
        newColors[i * 3 + 1] = t * 0.9;
        newColors[i * 3 + 2] = 0.3 + t * 0.6;
      }
    } else if (mode === 'normal') {
      // Pseudo normals via XYZ normalized
      for (let i = 0; i < n; i++) {
        newColors[i * 3]     = (this.originalPositions[i*3]     + 1) * 0.5;
        newColors[i * 3 + 1] = (this.originalPositions[i*3 + 1] + 1) * 0.5;
        newColors[i * 3 + 2] = (this.originalPositions[i*3 + 2] + 1) * 0.5;
      }
    }

    this.pointCloud.geometry.attributes.color.array.set(newColors);
    this.pointCloud.geometry.attributes.color.needsUpdate = true;
  }

  setBackground(mode) {
    if (mode === 'dark')  { this.renderer.setClearColor(0x09090f, 1); this._removeStars(); }
    if (mode === 'light') { this.renderer.setClearColor(0xf0f0f5, 1); this._removeStars(); }
    if (mode === 'space') { this.renderer.setClearColor(0x010108, 1); this._addStars(); }
    if (mode === 'grid')  { this.renderer.setClearColor(0x0a0a14, 1); this._removeStars(); }
  }

  _addStars() {
    this._removeStars();
    const n = 2000;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i*3]   = (Math.random() - 0.5) * 400;
      pos[i*3+1] = (Math.random() - 0.5) * 400;
      pos[i*3+2] = (Math.random() - 0.5) * 400;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this._stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, sizeAttenuation: true }));
    this.scene.add(this._stars);
  }

  _removeStars() {
    if (this._stars) { this.scene.remove(this._stars); this._stars = null; }
  }

  setVisibility(what, visible) {
    if (what === 'points' && this.pointCloud) this.pointCloud.visible = visible;
    if (what === 'cameras' && this.cameraGroup) this.cameraGroup.visible = visible;
    if (what === 'frustums' && this.cameraGroup) {
      this.cameraGroup.children.forEach(c => { if (c instanceof THREE.Group) c.visible = visible; });
    }
    if (what === 'grid' && this.gridHelper) this.gridHelper.visible = visible;
    if (what === 'axes') {
      if (visible) {
        if (!this.axesHelper) { this.axesHelper = new THREE.AxesHelper(3); this.scene.add(this.axesHelper); }
      } else {
        if (this.axesHelper) { this.scene.remove(this.axesHelper); this.axesHelper = null; }
      }
    }
  }

  setFrustumScale(scale) {
    // Rebuild frustums with new scale
    if (this._lastCameras) this.loadCameras(this._lastCameras, scale);
  }

  resetCamera() {
    this._cameraState.phi = 1.1;
    this._cameraState.theta = 0.4;
    this._cameraState.updateCamera();
  }

  screenshot() {
    this.renderer.render(this.scene, this.camera);
    const link = document.createElement('a');
    link.download = 'pointcloud_screenshot.png';
    link.href = this.canvas.toDataURL('image/png');
    link.click();
  }
}
