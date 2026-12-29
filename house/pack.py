"""Turns the drawn house into the files the page loads: five pictures of light, a relief, and the light on the lawn.

  python pack.py house.npz lawn.npz ../site/house
"""

import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

GROUPS = ("windows", "one", "two", "sign", "night")
LEFT, RIGHT, LOW, HIGH = -0.98, 0.98, -0.20, 0.66


def coded(x):
    """Light from 0 to about 50 in eight bits: x / (1 + x), and the square root of that."""
    return (np.sqrt(np.clip(x / (1 + x), 0, 1)) * 255 + 0.5).astype(np.uint8)


def main():
    house, lawn, to = np.load(sys.argv[1]), np.load(sys.argv[2]), Path(sys.argv[3])
    to.mkdir(parents=True, exist_ok=True)
    alpha = np.clip(house["alpha"].astype(np.float32), 0, 1)
    h, w = alpha.shape
    for g in GROUPS:
        x = house[g].astype(np.float32)
        if g == "night":
            Image.fromarray(np.dstack([coded(x), (alpha * 255 + 0.5).astype(np.uint8)])).save(to / "night.webp", quality=86, alpha_quality=95, method=6, exact=True)
        else:
            Image.fromarray(coded(x)).save(to / f"{g}.webp", quality=88, method=6)

    # The relief: how far away each point of a grid is. Beside an edge the nearer thing wins, and the sky takes the distance of what it touches.
    far = house["far"].astype(np.float32)
    far = np.where((alpha > 0.4) & (far < 1e6), far, 0)
    nx, ny = 385, round(384 * h / w) + 1
    cell = w / (nx - 1)
    near = np.where(far > 0, far, 1e6)
    near = cv2.erode(near, np.ones((3, 3), np.uint8), iterations=max(1, round(cell * 0.35)))
    grid = cv2.remap(near, *np.meshgrid(np.clip(np.arange(nx) * cell, 0, w - 1).astype(np.float32), np.clip(np.arange(ny) * (h - 1) / (ny - 1), 0, h - 1).astype(np.float32)), cv2.INTER_NEAREST)
    while (grid > 1e5).any():
        grown = cv2.erode(np.where(grid > 1e5, 1e6, grid), np.ones((3, 3), np.uint8))
        if (grown > 1e5).all():
            break
        grid = np.where(grid > 1e5, grown, grid)
    # Without edges, or trees and candy canes would tear when you look past them. A gentle curve is enough to make the house move rightly.
    grid = np.minimum(grid, 26).astype(np.float32)
    for _ in range(2):
        grid = cv2.blur(grid, (49, 49), borderType=cv2.BORDER_REPLICATE)
    grid, nx, ny = grid[::4, ::4], (nx + 3) // 4, (ny + 3) // 4
    code = np.clip(grid * 1000, 0, 65535).astype(np.uint16)
    Image.fromarray(np.dstack([code >> 8, code & 255, np.zeros_like(code)]).astype(np.uint8)).save(to / "far.png", optimize=True)

    rows = [cv2.resize(cv2.GaussianBlur(lawn[g].astype(np.float32), (0, 0), 2.0), (160, 100), interpolation=cv2.INTER_AREA) for g in GROUPS]
    Image.fromarray(coded(np.vstack(rows) * 4)).save(to / "lawn.png", optimize=True)
    (to / "house.json").write_text(json.dumps({"left": LEFT, "right": RIGHT, "low": LOW, "high": HIGH, "groups": GROUPS, "nx": nx, "ny": ny, "wide": w, "tall": h, "lawn": [-16, 16, 11, -9]}))
    print({p.name: p.stat().st_size for p in sorted(to.iterdir())})


if __name__ == "__main__":
    main()
