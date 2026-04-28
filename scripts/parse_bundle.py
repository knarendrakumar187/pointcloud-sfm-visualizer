#!/usr/bin/env python3
"""
parse_bundle.py
─────────────────────────────────────────────────────────────────────
Phase 4: Parse and analyse bundle.out output from Bundler SfM.

Features:
  • Reads bundle/bundle.out
  • Prints camera poses and reconstruction statistics
  • Exports a clean JSON summary
  • Optionally converts to a minimal PLY point cloud

Usage:
  python parse_bundle.py --bundle ./my_scene/bundle/bundle.out
  python parse_bundle.py --bundle ./my_scene/bundle/bundle.out --export-ply
"""

import argparse
import json
import math
import os
import struct
from pathlib import Path


# ── Rotation helpers ─────────────────────────────────────────────

def mat_transpose(R):
    return [[R[j][i] for j in range(3)] for i in range(3)]

def mat_vec_mul(M, v):
    return [sum(M[i][j] * v[j] for j in range(3)) for i in range(3)]

def camera_center(R, t):
    """World position of camera: C = -R^T * t"""
    RT = mat_transpose(R)
    neg_t = [-ti for ti in t]
    return mat_vec_mul(RT, neg_t)

def rotation_to_euler(R):
    """Convert 3×3 rotation matrix to Euler angles (degrees)."""
    sy = math.sqrt(R[0][0]**2 + R[1][0]**2)
    singular = sy < 1e-6
    if not singular:
        x = math.atan2( R[2][1], R[2][2])
        y = math.atan2(-R[2][0], sy)
        z = math.atan2( R[1][0], R[0][0])
    else:
        x = math.atan2(-R[1][2], R[1][1])
        y = math.atan2(-R[2][0], sy)
        z = 0
    return [math.degrees(a) for a in (x, y, z)]


# ── Parser ───────────────────────────────────────────────────────

def parse_bundle(path):
    with open(path, 'r') as f:
        lines = [l.strip() for l in f if l.strip() and not l.startswith('#')]

    idx = 0
    num_cameras, num_points = map(int, lines[idx].split())
    idx += 1

    cameras = []
    for c in range(num_cameras):
        f, k1, k2 = map(float, lines[idx].split()); idx += 1
        R = [list(map(float, lines[idx + r].split())) for r in range(3)]; idx += 3
        t = list(map(float, lines[idx].split())); idx += 1
        center = camera_center(R, t)
        euler  = rotation_to_euler(R)
        cameras.append({
            'id': c,
            'focal_px': round(f, 4),
            'k1': round(k1, 6),
            'k2': round(k2, 6),
            'R': R,
            't': t,
            'center': {'x': round(center[0], 4), 'y': round(center[1], 4), 'z': round(center[2], 4)},
            'euler_deg': {'roll': round(euler[0], 2), 'pitch': round(euler[1], 2), 'yaw': round(euler[2], 2)},
        })

    points = []
    xs, ys, zs = [], [], []
    for p in range(num_points):
        x, y, z = map(float, lines[idx].split()); idx += 1
        r, g, b = map(int,   lines[idx].split()); idx += 1
        vis_line = list(map(float, lines[idx].split())); idx += 1
        nv = int(vis_line[0])
        points.append({'x': x, 'y': y, 'z': z, 'r': r, 'g': g, 'b': b, 'num_views': nv})
        xs.append(x); ys.append(y); zs.append(z)

    bbox = {
        'x': [round(min(xs), 3), round(max(xs), 3)],
        'y': [round(min(ys), 3), round(max(ys), 3)],
        'z': [round(min(zs), 3), round(max(zs), 3)],
    } if xs else {}

    return cameras, points, bbox


# ── PLY export ───────────────────────────────────────────────────

def export_ply(points, out_path):
    with open(out_path, 'w') as f:
        f.write("ply\n")
        f.write("format ascii 1.0\n")
        f.write(f"element vertex {len(points)}\n")
        f.write("property float x\n")
        f.write("property float y\n")
        f.write("property float z\n")
        f.write("property uchar red\n")
        f.write("property uchar green\n")
        f.write("property uchar blue\n")
        f.write("end_header\n")
        for p in points:
            f.write(f"{p['x']:.6f} {p['y']:.6f} {p['z']:.6f} {p['r']} {p['g']} {p['b']}\n")
    print(f"  PLY exported → {out_path}")


# ── Report ───────────────────────────────────────────────────────

def print_report(cameras, points, bbox):
    print("\n╔════════════════════════════════════════╗")
    print("║    Bundler SfM — Reconstruction Report ║")
    print("╚════════════════════════════════════════╝\n")

    print(f"  Cameras : {len(cameras)}")
    print(f"  3D Points: {len(points):,}")

    if bbox:
        dx = bbox['x'][1] - bbox['x'][0]
        dy = bbox['y'][1] - bbox['y'][0]
        dz = bbox['z'][1] - bbox['z'][0]
        print(f"\n  Scene bounding box:")
        print(f"  X: [{bbox['x'][0]:8.3f}, {bbox['x'][1]:8.3f}]  span={dx:.3f}")
        print(f"  Y: [{bbox['y'][0]:8.3f}, {bbox['y'][1]:8.3f}]  span={dy:.3f}")
        print(f"  Z: [{bbox['z'][0]:8.3f}, {bbox['z'][1]:8.3f}]  span={dz:.3f}")

    print(f"\n  Camera poses:")
    print(f"  {'ID':>3}  {'Focal(px)':>10}  {'CenterX':>9}  {'CenterY':>9}  {'CenterZ':>9}  {'Yaw':>8}")
    print(f"  {'─'*3}  {'─'*10}  {'─'*9}  {'─'*9}  {'─'*9}  {'─'*8}")
    for cam in cameras[:20]:  # Show max 20
        c = cam['center']
        e = cam['euler_deg']
        print(f"  {cam['id']:>3}  {cam['focal_px']:>10.1f}  {c['x']:>9.3f}  {c['y']:>9.3f}  {c['z']:>9.3f}  {e['yaw']:>8.1f}°")
    if len(cameras) > 20:
        print(f"  ... and {len(cameras)-20} more cameras")

    obs = [p['num_views'] for p in points]
    if obs:
        print(f"\n  Point visibility:")
        print(f"  • Avg observations per point: {sum(obs)/len(obs):.1f}")
        print(f"  • Max observations: {max(obs)}")
        well_obs = sum(1 for o in obs if o >= 3)
        print(f"  • Points seen in ≥3 images: {well_obs:,} ({100*well_obs//len(obs)}%)")

    print()


# ── Main ─────────────────────────────────────────────────────────

def main():
    ap = argparse.ArgumentParser(description='Parse Bundler SfM output')
    ap.add_argument('--bundle', '-b', required=True, help='Path to bundle.out file')
    ap.add_argument('--export-ply', action='store_true', help='Export points as PLY')
    ap.add_argument('--json-out',   default=None, help='Save summary JSON to path')
    args = ap.parse_args()

    bundle_path = Path(args.bundle)
    if not bundle_path.exists():
        print(f"[ERROR] File not found: {bundle_path}")
        import sys; sys.exit(1)

    cameras, points, bbox = parse_bundle(bundle_path)
    print_report(cameras, points, bbox)

    # JSON summary
    summary = {
        'num_cameras': len(cameras),
        'num_points': len(points),
        'bbox': bbox,
        'cameras': cameras[:50],  # First 50 for brevity
    }
    json_out = args.json_out or str(bundle_path.parent / 'bundle_summary.json')
    with open(json_out, 'w') as f:
        json.dump(summary, f, indent=2)
    print(f"  JSON summary → {json_out}")

    if args.export_ply:
        ply_out = bundle_path.parent / 'bundle_export.ply'
        export_ply(points, ply_out)


if __name__ == '__main__':
    main()
