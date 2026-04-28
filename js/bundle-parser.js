/**
 * Bundler bundle.out Parser
 * Format: https://github.com/snavely/bundler_sfm#output-format
 */
class BundleParser {
  /**
   * Parse a bundle.out file
   * @param {string} text - File content as string
   * @returns {{ cameras: Array, points: Array }}
   */
  static parse(text) {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    let idx = 0;

    // First line: "# Bundle file v0.3" might already be filtered, so handle
    // Second: numCameras numPoints
    const [numCameras, numPoints] = lines[idx++].split(/\s+/).map(Number);

    const cameras = [];
    for (let c = 0; c < numCameras; c++) {
      // Line 1: f k1 k2
      const [f, k1, k2] = lines[idx++].split(/\s+/).map(Number);
      // Lines 2-4: 3x3 rotation matrix
      const R = [];
      for (let r = 0; r < 3; r++) {
        R.push(lines[idx++].split(/\s+/).map(Number));
      }
      // Line 5: translation t
      const t = lines[idx++].split(/\s+/).map(Number);
      cameras.push({ f, k1, k2, R, t });
    }

    const points = [];
    for (let p = 0; p < numPoints; p++) {
      // Line 1: XYZ position
      const [x, y, z] = lines[idx++].split(/\s+/).map(Number);
      // Line 2: RGB color (0-255)
      const [r, g, b] = lines[idx++].split(/\s+/).map(Number);
      // Line 3: visibility list (num_views, then view_idx key_idx px py)
      const visLine = lines[idx++].split(/\s+/).map(Number);
      const numViews = visLine[0];
      const visibility = [];
      for (let v = 0; v < numViews; v++) {
        visibility.push({
          camIdx: visLine[1 + v * 4],
          keyIdx: visLine[2 + v * 4],
          px: visLine[3 + v * 4],
          py: visLine[4 + v * 4],
        });
      }
      points.push({ x, y, z, r: r / 255, g: g / 255, b: b / 255, visibility });
    }

    return { cameras, points, numCameras, numPoints };
  }

  /**
   * Convert bundle data to PLY-compatible arrays
   */
  static toPointArrays(bundleData) {
    const { points } = bundleData;
    const n = points.length;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);

    for (let i = 0; i < n; i++) {
      positions[i * 3]     = points[i].x;
      positions[i * 3 + 1] = points[i].y;
      positions[i * 3 + 2] = points[i].z;
      colors[i * 3]     = points[i].r;
      colors[i * 3 + 1] = points[i].g;
      colors[i * 3 + 2] = points[i].b;
    }
    return { positions, colors, numVertices: n, hasColor: true };
  }

  /**
   * Compute camera world-space position from R, t
   * Camera center C = -R^T * t
   */
  static cameraCenter(cam) {
    const { R, t } = cam;
    // R^T * t
    return {
      x: -(R[0][0] * t[0] + R[1][0] * t[1] + R[2][0] * t[2]),
      y: -(R[0][1] * t[0] + R[1][1] * t[1] + R[2][1] * t[2]),
      z: -(R[0][2] * t[0] + R[1][2] * t[1] + R[2][2] * t[2]),
    };
  }
}
