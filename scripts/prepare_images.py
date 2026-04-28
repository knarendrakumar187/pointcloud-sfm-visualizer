#!/usr/bin/env python3
"""
prepare_images.py
─────────────────────────────────────────────────────────────────────
Phase 2: Image preparation utility for Bundler SfM pipeline.

Steps performed:
  1. Validates and resizes images if needed
  2. Extracts EXIF focal lengths via jhead/PIL
  3. Generates list.txt (required by Bundler)
  4. Reports dataset quality

Usage:
  python prepare_images.py --input ./images --output ./my_scene
"""

import os
import sys
import struct
import shutil
import argparse
import json
from pathlib import Path

# Try PIL/Pillow for EXIF
try:
    from PIL import Image, ExifTags
    HAS_PIL = True
except ImportError:
    HAS_PIL = False
    print("[WARN] Pillow not installed. Run: pip install Pillow")


# ── EXIF focal length extraction ─────────────────────────────────

def get_exif_focal_mm(filepath):
    """Return focal length in mm from EXIF, or None."""
    if not HAS_PIL:
        return None
    try:
        img = Image.open(filepath)
        exif_raw = img._getexif()
        if not exif_raw:
            return None
        exif = {ExifTags.TAGS.get(k, k): v for k, v in exif_raw.items()}

        # FocalLength is an IFDRational or tuple
        fl = exif.get('FocalLength')
        if fl is None:
            return None
        if hasattr(fl, 'numerator'):
            return float(fl.numerator) / float(fl.denominator)
        if isinstance(fl, tuple):
            return fl[0] / fl[1]
        return float(fl)
    except Exception:
        return None


def get_sensor_width_mm(filepath):
    """
    Estimate sensor width from EXIF FocalPlaneXResolution, or return
    a common default (36mm for full-frame).
    """
    if not HAS_PIL:
        return 36.0
    try:
        img = Image.open(filepath)
        exif_raw = img._getexif()
        if not exif_raw:
            return 36.0
        exif = {ExifTags.TAGS.get(k, k): v for k, v in exif_raw.items()}
        fpx = exif.get('FocalPlaneXResolution')
        w   = exif.get('ExifImageWidth') or img.width

        if fpx and hasattr(fpx, 'numerator'):
            fpx_dpi = float(fpx.numerator) / float(fpx.denominator)
            # Convert pixels-per-mm to sensor width
            return w / (fpx_dpi / 25.4)
    except Exception:
        pass
    return 36.0  # default full-frame


def focal_mm_to_pixels(focal_mm, img_width, sensor_w_mm):
    """Convert focal length (mm) to pixels."""
    return focal_mm * img_width / sensor_w_mm


# ── Image validation ─────────────────────────────────────────────

def validate_images(input_dir, min_size=600):
    """Check images and return list of valid paths."""
    exts = {'.jpg', '.jpeg', '.JPG', '.JPEG'}

    input_path = Path(input_dir)
    if not input_path.exists():
        print(f"\n[ERROR] Input directory not found: '{input_dir}'")
        print(f"        Create it and add JPEG images first:")
        print(f"        mkdir {input_dir}")
        print(f"        Then copy your .jpg photos into it.\n")
        sys.exit(1)

    images = sorted([p for p in input_path.iterdir() if p.suffix in exts])

    if not images:
        print(f"[ERROR] No JPEG images found in {input_dir}")
        sys.exit(1)

    print(f"\n" + "-"*55)
    print(f"  Found {len(images)} JPEG images")
    print("-"*55)

    valid = []
    issues = []
    for p in images:
        if not HAS_PIL:
            valid.append(p)
            continue
        try:
            img = Image.open(p)
            w, h = img.size
            if w < min_size or h < min_size:
                issues.append(f"  [SKIP] {p.name}: too small ({w}x{h})")
                continue
            valid.append(p)
            print(f"  [OK] {p.name:30s}  {w:5d}x{h:<5d}")
        except Exception as e:
            issues.append(f"  [SKIP] {p.name}: {e}")

    for issue in issues:
        print(issue)

    return valid


# ── list.txt generation ───────────────────────────────────────────

def generate_list_txt(images, output_dir):
    """
    Generate list.txt for Bundler.
    Format per line: <image_path> <focal_length_px> 0 0
    If no EXIF, focal = 0 (Bundler will try to estimate it).
    """
    os.makedirs(output_dir, exist_ok=True)
    list_path = Path(output_dir) / 'list.txt'
    report = []

    with open(list_path, 'w') as f:
        for img_path in images:
            # Copy image to output dir
            dest = Path(output_dir) / img_path.name
            if not dest.exists():
                shutil.copy2(img_path, dest)

            # Compute focal in pixels
            focal_mm   = get_exif_focal_mm(img_path)
            if HAS_PIL and focal_mm:
                try:
                    img = Image.open(img_path)
                    w   = img.width
                    sw  = get_sensor_width_mm(img_path)
                    focal_px = focal_mm_to_pixels(focal_mm, w, sw)
                except Exception:
                    focal_px = 0.0
            else:
                focal_px = 0.0

            f.write(f"{img_path.name} {focal_px:.4f} 0 0\n")
            report.append({'name': img_path.name, 'focal_mm': focal_mm, 'focal_px': focal_px})
            status = f"{focal_px:.0f}px" if focal_px else "no EXIF"
            print(f"  -> {img_path.name:30s}  focal={status}")

    print(f"\n  list.txt written -> {list_path}")
    return list_path, report


# ── Main ─────────────────────────────────────────────────────────

def main():
    ap = argparse.ArgumentParser(description='Bundler SfM image preparation')
    ap.add_argument('--input',  '-i', required=True, help='Directory with JPEG images')
    ap.add_argument('--output', '-o', default='./my_scene', help='Output working directory')
    ap.add_argument('--min-size', type=int, default=600, help='Minimum image dimension (px)')
    args = ap.parse_args()

    print("\n" + "="*42)
    print("   Bundler SfM -- Image Preparation")
    print("="*42 + "\n")

    images = validate_images(args.input, args.min_size)
    if len(images) < 2:
        print("[ERROR] Need at least 2 valid images for reconstruction.")
        sys.exit(1)

    list_path, report = generate_list_txt(images, args.output)

    # Save JSON report
    report_path = Path(args.output) / 'image_report.json'
    with open(report_path, 'w') as f:
        json.dump({'images': report, 'total': len(images)}, f, indent=2)

    no_exif = sum(1 for r in report if not r['focal_mm'])
    print("\n" + "-"*55)
    print("  Summary:")
    print(f"  * {len(images)} images prepared")
    print(f"  * {len(images) - no_exif} have EXIF focal length")
    print(f"  * {no_exif} missing EXIF (Bundler will estimate)")
    print("  Next step (on Linux/WSL):")
    print("  cd \"/mnt/e/sems/sem 6/Multi media/project/my_scene\"")
    print("  export BASE_PATH=~/multimedia_project/bundler_sfm")
    print("  bash $BASE_PATH/RunBundler.sh")
    print("-"*55 + "\n")


if __name__ == '__main__':
    main()
