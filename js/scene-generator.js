/**
 * Procedural demo scene generator
 * Creates a synthetic 3D point cloud for demonstration
 */
class SceneGenerator {
  /**
   * Generate a demo point cloud resembling a building facade + ground
   */
  static generateDemo() {
    const points = [];
    const rng = SceneGenerator._rng(42);

    // Ground plane
    for (let i = 0; i < 800; i++) {
      points.push({
        x: (rng() - 0.5) * 12, y: -2 + (rng() - 0.5) * 0.15, z: (rng() - 0.5) * 10,
        r: 0.35 + rng() * 0.15, g: 0.32 + rng() * 0.12, b: 0.25 + rng() * 0.1
      });
    }

    // Building front face
    for (let y = -1.8; y < 3.5; y += 0.12) {
      for (let x = -3; x < 3; x += 0.12) {
        const n = rng() * 0.04;
        const isWindow = ((x + 3) % 1.2 > 0.25 && (x + 3) % 1.2 < 0.95) &&
                         ((y + 1.8) % 1.1 > 0.2 && (y + 1.8) % 1.1 < 0.85);
        points.push({
          x: x + n, y: y + n, z: -2 + n,
          r: isWindow ? 0.3 + rng() * 0.2 : 0.75 + rng() * 0.15,
          g: isWindow ? 0.4 + rng() * 0.3 : 0.7 + rng() * 0.1,
          b: isWindow ? 0.6 + rng() * 0.3 : 0.65 + rng() * 0.1
        });
      }
    }

    // Building right side
    for (let y = -1.8; y < 3.5; y += 0.15) {
      for (let z = -2; z < 2; z += 0.15) {
        const n = rng() * 0.04;
        points.push({
          x: 3 + n, y: y + n, z: z + n,
          r: 0.55 + rng() * 0.15, g: 0.52 + rng() * 0.1, b: 0.5 + rng() * 0.1
        });
      }
    }

    // Roof
    for (let i = 0; i < 300; i++) {
      points.push({
        x: (rng() - 0.5) * 6, y: 3.5 + (rng() - 0.5) * 0.1, z: (rng() - 0.5) * 4 - 0.5,
        r: 0.4 + rng() * 0.2, g: 0.35 + rng() * 0.15, b: 0.3 + rng() * 0.1
      });
    }

    // Foreground scatter (vegetation / clutter)
    for (let i = 0; i < 400; i++) {
      const angle = rng() * Math.PI * 2;
      const rad = 3 + rng() * 5;
      points.push({
        x: Math.cos(angle) * rad, y: -2 + rng() * 1.5, z: Math.sin(angle) * rad - 2,
        r: 0.15 + rng() * 0.25, g: 0.35 + rng() * 0.35, b: 0.1 + rng() * 0.15
      });
    }

    // Convert to typed arrays
    const n = points.length;
    const positions = new Float32Array(n * 3);
    const colors    = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      positions[i * 3]     = points[i].x;
      positions[i * 3 + 1] = points[i].y;
      positions[i * 3 + 2] = points[i].z;
      colors[i * 3]     = Math.min(1, points[i].r);
      colors[i * 3 + 1] = Math.min(1, points[i].g);
      colors[i * 3 + 2] = Math.min(1, points[i].b);
    }

    // Generate demo cameras arranged in arc
    const cameras = [];
    const numCams = 12;
    for (let c = 0; c < numCams; c++) {
      const angle = (c / numCams) * Math.PI * 1.2 - Math.PI * 0.1;
      const r = 8 + (c % 3) * 1.5;
      cameras.push({
        f: 800 + c * 20,
        center: {
          x: Math.sin(angle) * r,
          y: -0.5 + (c % 3) * 0.8,
          z: Math.cos(angle) * r - 2
        },
        R: [[1,0,0],[0,1,0],[0,0,1]],
        lookAt: { x: 0, y: 0.5, z: -2 }
      });
    }

    return { positions, colors, numVertices: n, hasColor: true, cameras };
  }

  // Simple seeded PRNG (Mulberry32)
  static _rng(seed) {
    return function() {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
}
