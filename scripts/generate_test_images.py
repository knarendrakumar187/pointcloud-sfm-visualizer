"""
generate_test_images.py
Creates synthetic JPEG test images with fake EXIF focal length data
so you can test prepare_images.py without needing a real camera.
"""
import os
import struct
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("Run: pip install Pillow")
    exit(1)

import piexif
import math
import random

OUT_DIR = Path(__file__).parent.parent / "my_photos"
OUT_DIR.mkdir(exist_ok=True)

# Fake focal length: 24mm, sensor 36mm wide, image 1920px wide
# focal_px = 24 * 1920 / 36 = 1280
FOCAL_MM   = 24
SENSOR_MM  = 36
IMG_W, IMG_H = 1920, 1080

def make_exif(focal_mm):
    """Create a minimal EXIF blob with FocalLength."""
    exif_dict = {
        "0th": {
            piexif.ImageIFD.Make:  b"TestCamera",
            piexif.ImageIFD.Model: b"SynthCam 1.0",
        },
        "Exif": {
            piexif.ExifIFD.FocalLength:      (int(focal_mm * 100), 100),
            piexif.ExifIFD.PixelXDimension:  IMG_W,
            piexif.ExifIFD.PixelYDimension:  IMG_H,
            # FocalPlaneXResolution in pixels per mm → IMG_W / SENSOR_MM
            piexif.ExifIFD.FocalPlaneXResolution: (int(IMG_W * 1000 / SENSOR_MM), 1000),
            piexif.ExifIFD.FocalPlaneResolutionUnit: 3,  # mm
        },
        "GPS": {},
        "1st": {},
    }
    return piexif.dump(exif_dict)


def draw_scene(draw, seed, view_angle):
    """Draw a simple synthetic 3D-like scene (box + background)."""
    rng = random.Random(seed)

    # Sky gradient (simulate)
    for y in range(IMG_H // 2):
        r = int(100 + y * 0.15)
        g = int(130 + y * 0.10)
        b = int(180 + y * 0.05)
        draw.line([(0, y), (IMG_W, y)], fill=(r, g, b))

    # Ground
    draw.rectangle([(0, IMG_H//2), (IMG_W, IMG_H)], fill=(80, 100, 70))

    # Building (box, shifted slightly by view angle to simulate parallax)
    cx = IMG_W // 2 + int(view_angle * 30)
    bw, bh = 400, 500
    # Front face
    draw.rectangle([(cx - bw//2, IMG_H//2 - bh), (cx + bw//2, IMG_H//2)],
                   fill=(200, 190, 175), outline=(100, 90, 80), width=2)
    # Roof (slant)
    draw.polygon([(cx - bw//2, IMG_H//2 - bh),
                  (cx + bw//2, IMG_H//2 - bh),
                  (cx + bw//2 + 60, IMG_H//2 - bh - 80),
                  (cx - bw//2 + 60, IMG_H//2 - bh - 80)],
                 fill=(120, 80, 60))
    # Windows
    for row in range(3):
        for col in range(3):
            wx = cx - bw//2 + 60 + col * 120
            wy = IMG_H//2 - bh + 60 + row * 140
            shade = rng.randint(80, 160)
            draw.rectangle([(wx, wy), (wx+70, wy+90)],
                           fill=(shade, shade+20, shade+40), outline=(50,50,50))

    # Some foreground trees
    for i in range(5):
        tx = rng.randint(50, IMG_W-50)
        ty = IMG_H//2 + rng.randint(20, 80)
        draw.ellipse([(tx-30, ty-60), (tx+30, ty)], fill=(30+rng.randint(0,40), 90+rng.randint(0,30), 30))
        draw.rectangle([(tx-5, ty), (tx+5, ty+40)], fill=(80,50,30))

    # Noise for realism
    for _ in range(3000):
        x = rng.randint(0, IMG_W-1)
        y = rng.randint(0, IMG_H-1)
        c = rng.randint(0, 255)
        draw.point((x, y), fill=(c, c, c))


def main():
    NUM_IMAGES = 12

    # Check piexif availability
    try:
        import piexif
    except ImportError:
        print("[ERROR] piexif not installed. Run: pip install piexif")
        return

    print(f"\n  Generating {NUM_IMAGES} synthetic test images...")
    print(f"  Output: {OUT_DIR}\n")

    for i in range(NUM_IMAGES):
        img = Image.new("RGB", (IMG_W, IMG_H), (200, 200, 200))
        draw = ImageDraw.Draw(img)

        # Slightly different viewpoint for each image (simulates camera arc)
        angle = (i - NUM_IMAGES // 2) * 2.5  # degrees offset
        draw_scene(draw, seed=i, view_angle=angle)

        # Add frame number text
        draw.rectangle([(10, 10), (220, 50)], fill=(0, 0, 0, 180))
        draw.text((15, 15), f"Frame {i:02d}  angle={angle:.1f}deg", fill=(255, 255, 255))

        # Embed EXIF with focal length
        exif_bytes = make_exif(FOCAL_MM)

        fname = OUT_DIR / f"image_{i:03d}.jpg"
        img.save(str(fname), "JPEG", quality=92, exif=exif_bytes)
        print(f"  [OK] {fname.name}  ({IMG_W}x{IMG_H}, focal={FOCAL_MM}mm)")

    print(f"\n  Done! {NUM_IMAGES} images written to: {OUT_DIR}")
    print(f"\n  Now run:")
    print(f"  python scripts/prepare_images.py --input ./my_photos --output ./my_scene\n")


if __name__ == "__main__":
    main()
