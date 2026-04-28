# 3D Scene Reconstruction — Bundler SfM Project Guide

> **Multimedia Semester 6 Project**  
> Workspace: `e:\sems\sem 6\Multi media\project`

---

## What Was Built

| Component | File | Purpose |
|---|---|---|
| **Visualizer UI** | `index.html` | Full 3D point cloud viewer |
| **CSS** | `css/style.css` | Dark glassmorphism UI |
| **PLY Parser** | `js/ply-loader.js` | Reads ASCII + Binary PLY |
| **Bundle Parser** | `js/bundle-parser.js` | Reads `bundle.out` camera poses |
| **Demo Generator** | `js/scene-generator.js` | Synthetic building point cloud |
| **Three.js Engine** | `js/visualizer.js` | WebGL renderer + orbit controls |
| **UI Controller** | `js/ui.js` | Wires all controls |
| **Image Prep** | `scripts/prepare_images.py` | EXIF extraction + list.txt |
| **Result Parser** | `scripts/parse_bundle.py` | Analyse bundle.out output |

---

## Running the Visualizer (Windows — No Linux Needed)

```bash
# From your project directory:
python -m http.server 8765

# Then open in browser:
http://localhost:8765
```

The visualizer runs entirely in the browser — no build step needed.

---

## 3-Phase Workflow

### Phase 1 — Prepare Images (Windows ✅)

```bash
pip install Pillow
python scripts/prepare_images.py --input ./my_photos --output ./my_scene
```

This:
- Validates all JPEGs
- Extracts EXIF focal lengths
- Generates `list.txt` required by Bundler

### Phase 2 — Run Bundler SfM (Linux / WSL required)

```bash
# Install WSL (Windows Subsystem for Linux) once:
wsl --install

# Then inside WSL:
sudo apt-get install build-essential cmake libjpeg-dev libpng-dev jhead imagemagick python3

git clone https://github.com/snavely/bundler_sfm.git
cd bundler_sfm && make
export LD_LIBRARY_PATH=$LD_LIBRARY_PATH:$(pwd)/bin

# Copy prepared scene from Windows:
cp -r /mnt/e/sems/sem\ 6/Multi\ media/project/my_scene ./

cd my_scene
bash ../RunBundler.sh
```

> [!TIP]
> Your images go in `my_scene/`, the output appears in `my_scene/bundle/bundle.out`

### Phase 3 — Visualize Results (Windows ✅)

1. Copy `bundle/bundle.out` or `bundle/bundle.ply` to your Windows drive
2. Open `http://localhost:8765`
3. Drag & drop the file onto the visualizer OR use the Import buttons

---

## Visualizer Features

| Feature | How to Use |
|---|---|
| **Load PLY** | Drag `.ply` onto left upload zone, or Browse |
| **Load bundle.out** | Click "Load" on the bundle.out panel |
| **Demo Scene** | "Load Demo Scene" button — instant 4.7K points + 12 cameras |
| **Point Size** | Left sidebar slider |
| **Color Modes** | RGB / Height / Depth / Normal — switches per-vertex coloring |
| **Background** | Dark / Space (starfield) / Light / Grid |
| **Visibility** | Toggle points, cameras, frustums, grid, axes |
| **Camera Frustums** | Purple wireframe pyramids showing each camera's field of view |
| **Auto Rotate** | Slowly orbits the scene |
| **Screenshot** | Camera icon → saves PNG |
| **Fullscreen** | Expand icon in topbar |

---

## bundle.out Format Reference

```
# Bundle file v0.3
<num_cameras> <num_points>

# Per camera (repeated num_cameras times):
<focal_length> <k1> <k2>
<R[0][0]> <R[0][1]> <R[0][2]>
<R[1][0]> <R[1][1]> <R[1][2]>
<R[2][0]> <R[2][1]> <R[2][2]>
<t[0]> <t[1]> <t[2]>

# Per 3D point (repeated num_points times):
<x> <y> <z>
<r> <g> <b>          (0-255)
<num_views> <view1_cam> <view1_key> <view1_px> <view1_py> ...
```

**Camera projection:**
```
P  = R * X + t          # world → camera
p  = -P / P.z           # perspective division
p' = f * r(p) * p       # pixel coords
r(p) = 1 + k1*||p||² + k2*||p||⁴   # radial distortion
```

**Camera world position:**
```
C = -Rᵀ · t
```

---

## Analysing Results (Python)

```bash
# Parse and print report:
python scripts/parse_bundle.py --bundle my_scene/bundle/bundle.out

# Also export a clean PLY:
python scripts/parse_bundle.py --bundle my_scene/bundle/bundle.out --export-ply
```

Output:
- `bundle_summary.json` — camera poses, bounding box
- `bundle_export.ply` — importable into MeshLab / CloudCompare

---

## Recommended Datasets (if no photos available)

| Dataset | URL | Notes |
|---|---|---|
| Bundler examples | `bundler_sfm/examples/` | Bundled with repo |
| Notre Dame | [ETH3D](https://www.eth3d.net/datasets) | Classic SfM benchmark |
| Fountain P11 | Strecha dataset | 11 images, small scene |
| Oxford Buildings | [VGG](https://www.robots.ox.ac.uk/~vgg/data/oxbuildings/) | Large scale |

---

## Troubleshooting

| Issue | Fix |
|---|---|
| Bundler fails to find initial pair | Add `--init_pair1 0 --init_pair2 1` to `options.txt` |
| No EXIF focal length | Bundler estimates it; results may be less accurate |
| PLY renders black | Switch Color Mode to "Height" or "Depth" |
| Very slow rendering | Reduce Point Size slider; large PLY files (>1M pts) may lag |
| bundle.out parse error | Ensure file starts with `# Bundle file v0.3` header |

---

## Screenshots

![Welcome Screen](C:/Users/naren/.gemini/antigravity/brain/538ccf23-d697-4db9-a46b-a22a2f873eb3/initial_load_visualizer_1777382236678.png)
*Welcome overlay with import options*

![Demo Scene](C:/Users/naren/.gemini/antigravity/brain/538ccf23-d697-4db9-a46b-a22a2f873eb3/demo_scene_loaded_1777382250564.png)
*Loaded demo: 4.7K points, 12 camera frustums at 60 fps*
