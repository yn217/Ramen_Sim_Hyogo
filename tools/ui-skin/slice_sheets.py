#!/usr/bin/env python3
"""Slice the registered UI001-UI022 sheets into individual PNG parts (no repainting).

Parts are connected regions of the sheet's own alpha channel, cropped with a small padding and written
unchanged (pixel values are copied; only the canvas is cropped). Output:
  assets/ui-parts/<sheet>/<sheet>-r<row>c<col>.png
  data/ui-skin/parts.json   (part id -> sheet asset id, file, source rect, row/col, size)
Re-run is deterministic. Usage: python tools/ui-skin/slice_sheets.py [--root .]
"""
import argparse, glob, json, os
import numpy as np
from PIL import Image
from scipy import ndimage

BODY_ALPHA = 200        # near-opaque pixels define a part's body
GLOW_ALPHA = 6          # anything fainter than this is treated as empty
MERGE_CELLS = 0         # body fragments within MERGE_CELLS*DOWN px merge (frame + ornament pieces)
MIN_AREA = 1500         # px^2 of body pixels: drops dust/sparkles
DOWN = 4
PAD = 4

# Sheets laid out as regular grids (rows, cols) are split along the quietest rows/columns of the body mask.
# Everything else is split by connected body regions.
GRIDS = {
    "ui003": (4, 3), "ui004": (3, 4), "ui006": (2, 4), "ui008": (2, 6),
    "ui010": (4, 4), "ui011": (4, 5), "ui015": (2, 4), "ui017": (2, 2),
}

def valley_cuts(profile, parts):
    """Indices that split `profile` into `parts` runs at its lowest-occupancy valleys."""
    n = len(profile)
    smooth = np.convolve(profile.astype(float), np.ones(9) / 9, mode="same")
    cuts = []
    for k in range(1, parts):
        centre = n * k / parts
        lo, hi = int(centre - n / parts / 2.2), int(centre + n / parts / 2.2)
        cuts.append(lo + int(np.argmin(smooth[lo:hi])))
    return cuts

def grid_seeds(body, rows, cols):
    h, w = body.shape
    ycuts = [0] + valley_cuts(body.sum(axis=1), rows) + [h]
    xcuts = [0] + valley_cuts(body.sum(axis=0), cols) + [w]
    seeds = np.zeros((h, w), dtype=np.int32)
    index = 0
    for r in range(rows):
        for c in range(cols):
            index += 1
            seeds[ycuts[r]:ycuts[r + 1], xcuts[c]:xcuts[c + 1]] = np.where(body[ycuts[r]:ycuts[r + 1], xcuts[c]:xcuts[c + 1]], index, 0)
    return seeds

def slice_sheet(path, out_dir, sheet_id):
    im = Image.open(path).convert("RGBA")
    arr = np.array(im)
    alpha = arr[:, :, 3]
    body = alpha > BODY_ALPHA
    h, w = body.shape
    hc, wc = h // DOWN, w // DOWN
    if sheet_id in GRIDS:
        seeds = grid_seeds(body, *GRIDS[sheet_id])
        keep = [i for i in range(1, int(seeds.max()) + 1) if (seeds == i).sum() >= MIN_AREA]
    else:
        hc, wc = h // DOWN, w // DOWN
        small = body[: hc * DOWN, : wc * DOWN].reshape(hc, DOWN, wc, DOWN).any(axis=(1, 3))
        cell_labels, _ = ndimage.label(small, structure=np.ones((3, 3)))
        full = np.zeros((h, w), dtype=np.int32)
        full[: hc * DOWN, : wc * DOWN] = np.kron(cell_labels, np.ones((DOWN, DOWN), dtype=np.int32))
        seeds = np.where(body, full, 0)
        areas = np.bincount(seeds.ravel(), minlength=int(seeds.max()) + 1)
        keep = [i for i in range(1, int(seeds.max()) + 1) if areas[i] >= MIN_AREA]
    if not keep:
        return []
    remap = np.zeros(int(seeds.max()) + 1, dtype=np.int32)
    for new, old in enumerate(keep, start=1):
        remap[old] = new
    seeds = remap[seeds]
    # Every faint (glow/shadow) pixel goes to the nearest part body; nothing is repainted.
    _, (iy, ix) = ndimage.distance_transform_edt(seeds == 0, return_indices=True)
    owner = seeds[iy, ix]
    owner = np.where(alpha > GLOW_ALPHA, owner, 0)
    boxes = []
    for index in range(1, len(keep) + 1):
        ys, xs = np.where(owner == index)
        boxes.append([int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1, index])
    if not boxes:
        return []
    # Row-major order: cluster by vertical centre, then sort by x.
    boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
    rows, current = [], [boxes[0]]
    for b in boxes[1:]:
        ref = current[0]
        if (b[1] + b[3]) / 2 - (ref[1] + ref[3]) / 2 < 0.6 * min(ref[3] - ref[1], b[3] - b[1]):
            current.append(b)
        else:
            rows.append(current); current = [b]
    rows.append(current)
    parts = []
    os.makedirs(out_dir, exist_ok=True)
    for r, row in enumerate(rows):
        for c, (x0, y0, x1, y1, owner_index) in enumerate(sorted(row, key=lambda b: b[0])):
            x0, y0 = max(0, x0 - PAD), max(0, y0 - PAD)
            x1, y1 = min(im.width, x1 + PAD), min(im.height, y1 + PAD)
            part_id = f"{sheet_id}-r{r}c{c}"
            fname = f"{part_id}.png"
            crop = arr[y0:y1, x0:x1].copy()
            crop[owner[y0:y1, x0:x1] != owner_index, 3] = 0   # remove neighbours' glow only
            Image.fromarray(crop, "RGBA").save(os.path.join(out_dir, fname), compress_level=6)
            parts.append({"id": part_id, "sheet": sheet_id.upper(), "file": f"assets/ui-parts/{sheet_id}/{fname}",
                          "source": {"x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0}, "row": r, "col": c,
                          "width": x1 - x0, "height": y1 - y0})
    return parts

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--root", default="."); ap.add_argument("--only", nargs="*", help="re-slice only these sheet ids (e.g. ui017); others are kept from parts.json"); args = ap.parse_args()
    root = args.root
    parts_path = os.path.join(root, "data/ui-skin/parts.json")
    all_parts = {}
    if args.only and os.path.exists(parts_path):
        all_parts = json.load(open(parts_path, encoding="utf-8"))["sheets"]
    for sheet in sorted(glob.glob(os.path.join(root, "assets/ui/ui*/*.png"))):
        sheet_id = os.path.basename(os.path.dirname(sheet))
        if args.only and sheet_id not in args.only:
            continue
        out_dir = os.path.join(root, "assets/ui-parts", sheet_id)
        if os.path.isdir(out_dir):
            for old in os.listdir(out_dir):
                os.remove(os.path.join(out_dir, old))
        parts = slice_sheet(sheet, os.path.join(root, "assets/ui-parts", sheet_id), sheet_id)
        all_parts[sheet_id.upper()] = {"sheetFile": os.path.relpath(sheet, root).replace(os.sep, "/"), "parts": parts}
        print(sheet_id, len(parts), "parts", "rows:", (max(p["row"] for p in parts) + 1) if parts else 0)
    os.makedirs(os.path.join(root, "data/ui-skin"), exist_ok=True)
    with open(os.path.join(root, "data/ui-skin/parts.json"), "w", encoding="utf-8") as fh:
        json.dump({"schemaVersion": 1, "generatedBy": "tools/ui-skin/slice_sheets.py",
                   "note": "Parts are unmodified crops of the registered UI sheets. Status of every source asset stays 'draft'.",
                   "sheets": all_parts}, fh, ensure_ascii=False, indent=1)
if __name__ == "__main__":
    main()
