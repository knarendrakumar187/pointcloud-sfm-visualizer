/**
 * UI Controller — wires up all DOM interactions with Visualizer
 */

let viz = null;
let currentCameras = [];

/* ───── Helpers ───── */
function log(msg, type = 'info') {
  const el = document.getElementById('pipeline-log');
  const entry = document.createElement('div');
  entry.className = `log-entry log-${type}`;
  entry.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
  el.appendChild(entry);
  el.scrollTop = el.scrollHeight;
}

function setProgress(label, pct) {
  document.getElementById('progress-label').textContent = label;
  document.getElementById('progress-bar').style.width = pct + '%';
  document.getElementById('progress-pct').textContent = pct + '%';
}

function showProgress() { document.getElementById('load-progress').classList.remove('hidden'); }
function hideProgress() { document.getElementById('load-progress').classList.add('hidden'); }

function hideWelcome() {
  document.getElementById('welcome-overlay').classList.add('hidden');
}

function formatNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return n;
}

function updateSceneStats(numPoints, numCameras, bbox) {
  document.getElementById('stat-points').textContent = formatNum(numPoints);
  document.getElementById('stat-cameras').textContent = numCameras;
  document.getElementById('info-points').textContent = formatNum(numPoints) + ' pts';
  document.getElementById('info-cameras').textContent = numCameras + ' cams';

  if (bbox) {
    const s = bbox.size;
    document.getElementById('stat-bbox').textContent =
      `${s.x.toFixed(1)} × ${s.y.toFixed(1)} × ${s.z.toFixed(1)}`;
    const vol = s.x * s.y * s.z;
    document.getElementById('stat-density').textContent = vol > 0 ? (numPoints / vol).toFixed(0) + '/m³' : '—';
  }
}

function populateCameraList(cameras) {
  const list = document.getElementById('camera-list');
  list.innerHTML = '';
  if (!cameras || cameras.length === 0) {
    list.innerHTML = '<p class="empty-state">No cameras loaded</p>';
    return;
  }
  cameras.forEach((cam, i) => {
    const item = document.createElement('div');
    item.className = 'camera-item';
    item.innerHTML = `
      <div class="camera-dot"></div>
      <span class="camera-name">Cam ${String(i).padStart(2,'0')}</span>
      <span class="camera-focal">f=${(cam.f || 0).toFixed(0)}px</span>
    `;
    item.style.animationDelay = `${i * 0.04}s`;
    list.appendChild(item);
  });
}

/* ───── Scene Load ───── */
function onSceneLoaded(pointData, cameras) {
  hideWelcome();
  showProgress();
  setProgress('Building geometry...', 20);

  setTimeout(() => {
    setProgress('Uploading to GPU...', 50);
    const result = viz.loadPointCloud(pointData);
    setProgress('Rendering scene...', 80);

    currentCameras = cameras || [];
    if (currentCameras.length > 0) {
      viz._lastCameras = currentCameras;
      viz.loadCameras(currentCameras, parseFloat(document.getElementById('frustum-scale').value));
    }

    setProgress('Done!', 100);
    setTimeout(hideProgress, 600);

    updateSceneStats(pointData.numVertices, currentCameras.length, result);
    populateCameraList(currentCameras);
    log(`Loaded ${formatNum(pointData.numVertices)} points, ${currentCameras.length} cameras`, 'success');
  }, 50);
}

/* ───── File Handlers ───── */
function handlePLYFile(file) {
  log(`Loading PLY: ${file.name} (${(file.size/1024).toFixed(1)} KB)`, 'info');
  showProgress(); setProgress('Reading file...', 10);
  const reader = new FileReader();
  reader.onload = e => {
    try {
      setProgress('Parsing PLY...', 30);
      const data = PLYLoader.parse(e.target.result);
      onSceneLoaded(data, []);
      log(`PLY parsed: ${formatNum(data.numVertices)} vertices`, 'success');
    } catch(err) {
      hideProgress();
      log('PLY parse error: ' + err.message, 'error');
      alert('Failed to parse PLY file: ' + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
}

function handleBundleFile(file) {
  log(`Loading bundle.out: ${file.name}`, 'info');
  showProgress(); setProgress('Reading file...', 10);
  const reader = new FileReader();
  reader.onload = e => {
    try {
      setProgress('Parsing bundle...', 30);
      const bundle = BundleParser.parse(e.target.result);
      const pointData = BundleParser.toPointArrays(bundle);
      // Compute camera centers
      const cameras = bundle.cameras.map(c => ({ ...c, center: BundleParser.cameraCenter(c) }));
      onSceneLoaded(pointData, cameras);
      log(`Bundle parsed: ${bundle.numCameras} cameras, ${bundle.numPoints} points`, 'success');
    } catch(err) {
      hideProgress();
      log('Bundle parse error: ' + err.message, 'error');
      alert('Failed to parse bundle.out: ' + err.message);
    }
  };
  reader.readAsText(file);
}

/* ───── Init ───── */
window.addEventListener('DOMContentLoaded', () => {
  // Loader
  const loaderStatus = document.getElementById('loader-status');
  const loaderSteps = ['Initializing WebGL renderer...','Loading Three.js scene...','Building shader programs...','Ready!'];
  let si = 0;
  const loaderInterval = setInterval(() => {
    si++;
    if (si < loaderSteps.length) {
      loaderStatus.textContent = loaderSteps[si];
    } else {
      clearInterval(loaderInterval);
      setTimeout(() => document.getElementById('loader-screen').classList.add('fade-out'), 400);
    }
  }, 450);

  // Init Visualizer
  viz = new Visualizer('three-canvas');

  // Stats update callback
  viz.onStatsUpdate = (fps, renderTime) => {
    document.getElementById('info-fps').textContent = fps + ' fps';
    document.getElementById('stat-render').textContent = renderTime.toFixed(1) + ' ms';
  };

  /* ── File Inputs ── */
  document.getElementById('file-ply').addEventListener('change', e => {
    if (e.target.files[0]) handlePLYFile(e.target.files[0]);
  });
  document.getElementById('file-bundle').addEventListener('change', e => {
    if (e.target.files[0]) handleBundleFile(e.target.files[0]);
  });

  /* ── Drag & Drop ── */
  const dropZone = document.getElementById('upload-ply');
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault(); dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.ply')) handlePLYFile(file);
    else if (file && file.name.endsWith('.out')) handleBundleFile(file);
    else alert('Please drop a .ply or .out file');
  });

  // Also allow drop anywhere on canvas
  const container = document.getElementById('canvas-container');
  container.addEventListener('dragover', e => e.preventDefault());
  container.addEventListener('drop', e => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.ply')) handlePLYFile(file);
    else if (file && file.name.endsWith('.out')) handleBundleFile(file);
  });

  /* ── Demo Scene ── */
  const loadDemo = () => {
    log('Generating demo scene...', 'info');
    const data = SceneGenerator.generateDemo();
    onSceneLoaded(data, data.cameras || []);
  };
  document.getElementById('btn-load-demo').addEventListener('click', loadDemo);
  document.getElementById('welcome-load-demo').addEventListener('click', loadDemo);

  /* ── Render Controls ── */
  document.getElementById('point-size').addEventListener('input', e => {
    const v = parseFloat(e.target.value);
    document.getElementById('val-point-size').textContent = v.toFixed(1);
    viz.setPointSize(v);
  });

  document.getElementById('point-opacity').addEventListener('input', e => {
    const v = parseFloat(e.target.value);
    document.getElementById('val-opacity').textContent = v.toFixed(2);
    viz.setPointOpacity(v);
  });

  /* ── Color Mode ── */
  document.getElementById('color-mode').addEventListener('click', e => {
    const btn = e.target.closest('.toggle-btn');
    if (!btn) return;
    document.querySelectorAll('#color-mode .toggle-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    viz.setColorMode(btn.dataset.mode);
    log(`Color mode: ${btn.dataset.mode}`, 'info');
  });

  /* ── Background Mode ── */
  document.getElementById('bg-mode').addEventListener('click', e => {
    const btn = e.target.closest('.toggle-btn');
    if (!btn) return;
    document.querySelectorAll('#bg-mode .toggle-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    viz.setBackground(btn.dataset.bg);
  });

  /* ── Visibility Toggles ── */
  [['vis-points','points'],['vis-cameras','cameras'],['vis-frustums','frustums'],
   ['vis-grid','grid'],['vis-axes','axes']].forEach(([id, what]) => {
    document.getElementById(id).addEventListener('change', e => {
      viz.setVisibility(what, e.target.checked);
    });
  });

  /* ── Frustum Scale ── */
  document.getElementById('frustum-scale').addEventListener('input', e => {
    const v = parseFloat(e.target.value);
    document.getElementById('val-frustum').textContent = v.toFixed(2);
    if (viz._lastCameras) viz.loadCameras(viz._lastCameras, v);
  });

  /* ── Camera Controls ── */
  document.getElementById('btn-reset-cam').addEventListener('click', () => viz.resetCamera());
  document.getElementById('btn-auto-rotate').addEventListener('click', function() {
    viz.autoRotate = !viz.autoRotate;
    this.textContent = viz.autoRotate ? 'Stop Rotate' : 'Auto Rotate';
    this.style.color = viz.autoRotate ? 'var(--accent-violet)' : '';
  });

  /* ── Screenshot ── */
  document.getElementById('btn-screenshot').addEventListener('click', () => viz.screenshot());

  /* ── Fullscreen ── */
  document.getElementById('btn-fullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  });

  log('UI ready', 'success');
});
