# 🚀 3D Point Cloud Reconstruction Pipeline: How to Run

This guide explains how to take a set of standard 2D photos and process them through the photogrammetry pipeline to create a 3D point cloud scene.

---

## Phase 1: Capture Good Photos
1. Take **30 to 50 photos** of a static object (like a statue, a textured box, or a building). 
2. Ensure there is **70% overlap** between consecutive photos (move slightly between each shot, keeping the object in frame).
3. Ensure the object is well-lit and has texture (avoid plain white walls or shiny/reflective surfaces like mirrors).
4. Place all these `.jpg` images into the `my_photos` folder in your project directory:
   `E:\sems\sem 6\Multi media\project\my_photos`
   *(Be sure to delete any old photos in that folder first!)*

---

## Phase 2: Prepare Images (Windows)
We need to resize the images and extract their camera metadata (EXIF) so the 3D engine knows the camera properties.

1. Open a **Windows PowerShell** terminal.
2. Run the following commands:
   ```powershell
   cd "E:\sems\sem 6\Multi media\project"

   # This cleans up the images, resizes them, and extracts EXIF data to the my_scene folder
   python scripts/prepare_images.py --input ./my_photos --output ./my_scene
   ```

---

## Phase 3: Run the 3D Math Engine (Linux/WSL)
The heavy mathematical calculations (Feature Extraction and Structure-from-Motion) are handled by the Linux engine.

1. Open your **Ubuntu (WSL)** terminal.
2. Run the following commands:
   ```bash
   # 1. Go to the prepared scene directory (mounted from your E: drive)
   cd "/mnt/e/sems/sem 6/Multi media/project/my_scene"

   # 2. Set the library paths so Linux knows where the Bundler engine is
   export BASE_PATH=~/multimedia_project/bundler_sfm
   export LD_LIBRARY_PATH=$LD_LIBRARY_PATH:$BASE_PATH/bin

   # 3. Clean up any previous run data so it starts fresh
   rm -rf bundle list_keys.txt list_tmp.txt matches.init.txt *.key *.pgm

   # 4. Start the reconstruction pipeline!
   bash $BASE_PATH/RunBundler.sh
   ```
*(Note: This step may take several minutes depending on how many photos you have. It will extract features, match them, and calculate the 3D points).*

---

## Phase 4: Visualize the 3D Scene (Windows)
Once Phase 3 says `[- Done -]`, your 3D files have been generated! Now we view them.

1. Go back to your **Windows PowerShell** terminal.
2. Start your custom 3D web viewer:
   ```powershell
   cd "E:\sems\sem 6\Multi media\project"
   python -m http.server 8765
   ```
3. Open your web browser (Chrome, Edge, etc.) and go to:
   **http://localhost:8765/index.html**
4. Click the **Load** button for `bundle.out`.
5. Browse to `E:\sems\sem 6\Multi media\project\my_scene\bundle\` and select the `bundle.out` file.

**You will now see your fully reconstructed 3D scene!** 
* In the left sidebar, make sure **Color Mode** is set to **RGB**.
* You can adjust the **Point Size** slider to make the points larger and easier to see.
* The purple pyramids represent the exact positions your camera was in when taking the photos!
