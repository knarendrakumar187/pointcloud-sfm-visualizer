# PointCloud 3D — Bundler SfM Visualizer

> **Semester 6 — Multimedia Project**  
> An interactive browser-based 3D point cloud viewer for visualizing Structure-from-Motion (SfM) reconstruction outputs.

---

## Overview

This project implements a **3D Scene Reconstruction Visualizer** that can load and render:
- `.ply` point cloud files (output of any SfM/photogrammetry tool)
- `bundle.out` files (output format of Bundler SfM)

Built entirely with **vanilla HTML, CSS, and JavaScript** using [Three.js](https://threejs.org/) for WebGL rendering. No build step, no framework, no installation needed.

---

## Features

- 🎯 **Load PLY files** — ASCII and Binary PLY formats supported
- 📷 **Load bundle.out** — Parses camera poses + 3D points from Bundler output
- 🌐 **Interactive 3D viewport** — Orbit, pan, zoom with mouse controls
- 🎨 **Color modes** — RGB / Height map / Depth / Normal-based coloring
- 📐 **Camera frustums** — Visualize estimated camera positions and field of view
- 🌌 **Background themes** — Dark / Space (starfield) / Light / Grid
- 📊 **Scene statistics** — Point count, camera count, bounding box, render time
- 💾 **Screenshot export** — Save the current view as PNG
- 🔄 **Auto-rotate** — Cinematic orbit animation
- 🎬 **Demo scene** — Built-in synthetic building point cloud (no file needed)

---

## Project Structure

```
project/
├── index.html                  ← Main app entry point
├── README.md                   ← This file
├── css/
│   └── style.css               ← UI styles (dark glassmorphism theme)
├── js/
│   ├── ply-loader.js           ← PLY file parser (ASCII + Binary)
│   ├── bundle-parser.js        ← Bundler bundle.out parser
│   ├── scene-generator.js      ← Procedural demo scene generator
│   ├── visualizer.js           ← Three.js WebGL renderer + controls
│   └── ui.js                   ← UI event wiring
└── scripts/
    ├── prepare_images.py       ← Image prep utility (EXIF + list.txt)
    └── parse_bundle.py         ← bundle.out analysis and PLY export
```

---

## Quick Start

### 1. Start a local server

```bash
python -m http.server 8765
```

### 2. Open in browser

```
http://localhost:8765
```

### 3. Load a scene

- Click **"Load Demo Scene"** to instantly see a synthetic point cloud
- Or **drag & drop** a `.ply` / `bundle.out` file onto the viewer
- Or use the **Import Data** panel on the left sidebar

---

## Mouse Controls

| Action | Control |
|---|---|
| Orbit (rotate) | Left click + drag |
| Pan | Right click + drag |
| Zoom | Scroll wheel |

---

## UI Controls

| Control | Description |
|---|---|
| Point Size | Adjusts rendered point radius |
| Point Opacity | Transparency of the point cloud |
| Color Mode | Switch between RGB / Height / Depth / Normal coloring |
| Background | Dark / Space / Light / Grid backgrounds |
| Visibility toggles | Show/hide points, cameras, frustums, grid, axes |
| Frustum Scale | Resize camera frustum wireframes |
| Reset View | Snap camera back to default position |
| Auto Rotate | Slowly orbits the scene |
| Screenshot | Saves current view as PNG |

---

## Python Utility Scripts

### Prepare images for SfM

```bash
pip install Pillow
python scripts/prepare_images.py --input ./my_photos --output ./my_scene
```

Extracts EXIF focal lengths and generates `list.txt` required by Bundler SfM.

### Analyse bundle.out

```bash
python scripts/parse_bundle.py --bundle ./my_scene/bundle/bundle.out
```

Prints camera poses, scene bounding box, and point visibility statistics.

```bash
# Also export a clean PLY file:
python scripts/parse_bundle.py --bundle ./bundle/bundle.out --export-ply
```

---

## File Format Support

### PLY (`.ply`)
Both **ASCII** and **Binary Little Endian** formats. Required vertex properties:
- `x y z` — 3D position (float)
- `red green blue` — color (uchar, optional)

### bundle.out
Standard [Bundler SfM](https://github.com/snavely/bundler_sfm) output format:
```
# Bundle file v0.3
<num_cameras> <num_points>
# Per camera: focal k1 k2, rotation matrix (3x3), translation (3x1)
# Per point:  XYZ, RGB, visibility list
```

---

## Tech Stack

| Technology | Purpose |
|---|---|
| HTML5 + CSS3 | UI structure and styling |
| Vanilla JavaScript | Application logic |
| [Three.js r128](https://threejs.org/) | WebGL 3D rendering |
| Python 3 (optional) | Image preparation and result analysis |
| Pillow (optional) | EXIF metadata extraction |

---

## Concepts Covered

This project demonstrates the following computer vision and multimedia concepts:

- **Structure from Motion (SfM)** — Recovering 3D structure from 2D image sequences
- **Camera projection model** — `P = R·X + t`, perspective division, radial distortion
- **Camera pose estimation** — Rotation matrix R, translation vector t, camera center `C = -Rᵀ·t`
- **Point cloud representation** — Sparse 3D reconstruction stored as XYZ+RGB vertices
- **PLY file format** — Standard polygon/point cloud interchange format
- **WebGL rendering** — GPU-accelerated 3D graphics in the browser
- **EXIF metadata** — Extracting focal length from image files

---

## Screenshots

| Welcome Screen | Loaded Demo Scene |
|---|---|
| Dark UI with import options | 4.7K points + 12 camera frustums @ 60 fps |

---

## Reference

- Bundler SfM paper: *Snavely, N., Seitz, S. M., & Szeliski, R. (2006). Photo Tourism: Exploring photo collections in 3D. ACM SIGGRAPH.*
- Bundler SfM repository: https://github.com/snavely/bundler_sfm *(reference only — not required to run this project)*
- Three.js: https://threejs.org/

---

## Notes

- Bundler SfM (to generate reconstructions from photos) requires **Linux or WSL**
- This visualizer runs entirely in the **browser on Windows** — no Linux needed
- Any `.ply` file from **MeshLab, CloudCompare, Open3D, or Colmap** can be loaded
