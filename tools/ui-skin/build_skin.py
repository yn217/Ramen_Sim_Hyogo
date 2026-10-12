#!/usr/bin/env python3
"""Build data/ui-skin/skin.json from data/ui-skin/parts.json (+ the sliced PNGs).

Measures, from the artwork itself (nothing is repainted):
  * content rectangle of parchment frames  -> 9-slice insets + text/content area
  * red banner rectangle of action buttons -> label area
  * the dark track / bright fill split of the status gauges
and combines them with a hand-curated role table (which part plays which UI role, and in which state).
Usage: python tools/ui-skin/build_skin.py [--root .]
"""
import argparse
import json
import os

import numpy as np
from PIL import Image


def load(root, rel):
    return np.array(Image.open(os.path.join(root, rel)).convert("RGBA")).astype(int)


def largest_rect(mask):
    h, w = mask.shape
    best = (0, 0, 0, 0, 0)
    heights = np.zeros(w, int)
    for y in range(h):
        heights = np.where(mask[y], heights + 1, 0)
        stack = []
        for x in range(w + 1):
            cur = heights[x] if x < w else 0
            start = x
            while stack and stack[-1][1] >= cur:
                sx, sh = stack.pop()
                area = sh * (x - sx)
                if area > best[0]:
                    best = (area, sx, y - sh + 1, x - sx, sh)
                start = sx
            stack.append((start, cur))
    _, x, y, ww, hh = best
    return {"x": int(x), "y": int(y), "w": int(ww), "h": int(hh)}


def parchment_rect(a):
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    return largest_rect((al > 240) & (r > 200) & (g > 180) & (b > 130) & (r - b > 25))


def red_banner_rect(a):
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    return largest_rect((al > 240) & (r > 150) & (g < 90) & (b < 90))


def insets(rect, w, h):
    return {"top": rect["y"], "right": w - rect["x"] - rect["w"], "bottom": h - rect["y"] - rect["h"], "left": rect["x"]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    root = ap.parse_args().root
    parts_doc = json.load(open(os.path.join(root, "data/ui-skin/parts.json"), encoding="utf-8"))
    parts = {p["id"]: p for sheet in parts_doc["sheets"].values() for p in sheet["parts"]}

    def part(pid):
        assert pid in parts, f"unknown part {pid}"
        return parts[pid]

    def grid(sheet, rows, cols):
        return [[f"{sheet}-r{r}c{c}" for c in range(cols)] for r in range(rows)]

    def size_of(pid):
        return [part(pid)["width"], part(pid)["height"]]

    roles = {}

    # --- frames with a parchment content area: 9-slice + content rect -------------------------------------------------
    frames = {
        "window.dialogue": "ui001-r0c0",
        "window.namePlate": "ui002-r0c0",
    }
    for role, pid in frames.items():
        p = part(pid)
        rect = parchment_rect(load(root, p["file"]))
        roles[role] = {"kind": "nineSlice", "part": pid, "size": [p["width"], p["height"]],
                       "slice": insets(rect, p["width"], p["height"]), "content": rect}

    # --- action buttons (UI010): 4 states x 4 variants, label sits on the red banner ---------------------------------
    g = grid("ui010", 4, 4)
    banner = {"x": 190, "y": 64, "w": 128, "h": 78}   # measured by eye on the 377x215 part (auto detection fails on the gradient)
    roles["button.action"] = {"kind": "stateSprite", "states": {"normal": g[0], "hover": g[1], "pressed": g[2], "disabled": g[3]},
                              "variants": ["taste", "save", "confirm", "explore"], "size": size_of(g[0][0]),
                              "labelRect": banner,
                              "note": "icon is part of the artwork; label text is rendered by React inside labelRect"}
    # --- small wooden buttons (UI003): skip / auto / log -------------------------------------------------------------
    g = grid("ui003", 4, 3)
    roles["button.dialogueTool"] = {"kind": "stateSprite", "states": {"normal": g[0], "hover": g[1], "pressed": g[2], "disabled": g[3]},
                                    "variants": ["skip", "auto", "log"], "size": size_of(g[0][0])}
    # --- round navigation (UI011): prev / next / rewind / forward / toggle -------------------------------------------
    g = grid("ui011", 4, 5)
    roles["button.nav"] = {"kind": "stateSprite", "states": {"normal": g[0], "hover": g[1], "pressed": g[2], "disabled": g[3]},
                           "variants": ["prev", "next", "rewind", "forward", "toggle"], "size": size_of(g[0][0])}
    # --- preview controls (UI015): 2 states x 4 ----------------------------------------------------------------------
    g = grid("ui015", 2, 4)
    roles["button.preview"] = {"kind": "stateSprite", "states": {"normal": g[0], "hover": g[1]},
                               "variants": ["sparkle", "refresh", "inspect", "swapVessel"], "size": size_of(g[0][0])}
    # --- top menu tabs (UI004): 3 state rows x 4 ---------------------------------------------------------------------
    g = grid("ui004", 3, 4)
    roles["tab.topMenu"] = {"kind": "stateSprite", "states": {"normal": g[0], "hover": g[1], "selected": g[2]},
                            "variants": ["map", "cooking", "shop", "festival"], "size": size_of(g[0][0])}
    # --- cooking tabs (UI006): 2 state rows x 4 ----------------------------------------------------------------------
    g = grid("ui006", 2, 4)
    roles["tab.cooking"] = {"kind": "stateSprite", "states": {"normal": g[0], "selected": g[1]},
                            "variants": ["recipe", "broth", "vessel", "toppings"], "size": size_of(g[0][0])}
    # --- ingredient card (UI007): normal / hover / selected / locked ------------------------------------------------
    roles["card.ingredient"] = {"kind": "stateSprite",
                                "states": {"normal": ["ui007-r0c0"], "hover": ["ui007-r0c1"], "selected": ["ui007-r1c0"], "locked": ["ui007-r1c1"]},
                                "variants": ["card"], "size": size_of("ui007-r0c0")}
    # --- 12 topping slots (UI008): empty / selected / disabled; r0c1 has a baked sample topping and is NOT used --------
    p = part("ui008-r0c0")
    roles["slot.topping"] = {"kind": "stateSprite",
                             "states": {"empty": ["ui008-r0c0"], "selected": ["ui008-r0c2"], "disabled": ["ui008-r0c3"]},
                             "variants": ["slot"], "size": size_of("ui008-r0c0"),
                             "content": parchment_rect(load(root, p["file"])),
                             "excluded": {"ui008-r0c1": "has a baked sample topping image inside the slot"}}
    # --- status gauges (UI009): 5 colours, plate on the left, bar on the right -------------------------------------
    gauges = {}
    for i, name in enumerate(["red", "blue", "green", "amber", "purple"]):
        pid = f"ui009-r{i}c0"
        a = load(root, part(pid)["file"])
        h, w = a.shape[:2]
        x0, y0, y1 = int(w * 0.40), int(h * 0.30), int(h * 0.70)
        band = a[y0:y1, x0:]
        sat = band[..., :3].max(axis=2) - band[..., :3].min(axis=2)
        cols = np.where(((sat > 90) & (band[..., 3] > 240)).sum(axis=0) > 3)[0]
        gauges[name] = {"part": pid, "size": [w, h],
                        "fillLeft": int(x0 + cols.min()) if len(cols) else int(w * 0.45),
                        "fillRightInSample": int(x0 + cols.max()) if len(cols) else int(w * 0.85),
                        "barTop": int(y0), "barBottom": int(y1)}
    roles["gauge.status"] = {"kind": "gauge", "variants": gauges,
                             "note": "sample art shows a partly filled bar; components stretch the fill slice and cover the rest with the dark track slice"}
    # --- result card (UI021): one large panel; regions measured from the 1536x1024 sheet ----------------------------
    p = part("ui021-r0c0")
    ox, oy = p["source"]["x"], p["source"]["y"]

    def rel(x, y, w, h):
        return {"x": x - ox, "y": y - oy, "w": w, "h": h}

    roles["panel.result"] = {"kind": "fixedLayout", "part": "ui021-r0c0", "size": [p["width"], p["height"]],
                             "regions": {
                                 "vessel": rel(140, 182, 380, 380),
                                 "gaugeRows": [rel(560, 187, 400, 72), rel(560, 285, 400, 72), rel(560, 383, 400, 72), rel(560, 481, 400, 72)],
                                 "medals": [rel(985, 255, 150, 210), rel(1130, 240, 150, 225), rel(1275, 235, 150, 235)],
                                 "grade": rel(985, 486, 430, 72),
                                 "hint": rel(125, 598, 1295, 232)},
                             "defects": ["UI021 has a fake transparency checkerboard baked into the vessel window; the preview covers it with the real bowl art"]}
    # --- confirm dialog (UI019): fixed layout; the dark label plate below the dialog is cropped away ------------------
    p = part("ui019-r0c0")
    roles["window.confirmDialog"] = {"kind": "fixedLayout", "part": "ui019-r0c0", "size": [p["width"], p["height"]],
                                     "crop": {"x": 0, "y": 0, "w": p["width"], "h": 620},
                                     "regions": {"title": {"x": 364, "y": 34, "w": 604, "h": 120},
                                                 "body": {"x": 270, "y": 190, "w": 800, "h": 245},
                                                 "buttonLeft": {"x": 286, "y": 468, "w": 355, "h": 72},
                                                 "buttonRight": {"x": 690, "y": 468, "w": 355, "h": 72}},
                                     "note": "left (red) = cancel/destructive, right (teal) = confirm; button texts rendered by React"}

    all_parts = {pid: {"file": p["file"], "size": [p["width"], p["height"]]} for pid, p in parts.items()}
    out = {"schemaVersion": 1, "generatedBy": "tools/ui-skin/build_skin.py",
           "referenceSize": {"width": 1920, "height": 1080},
           "note": "Every source asset (UI001-UI022) is still 'draft' in data/assets/asset-manifest.json; this file does not approve any asset.",
           "roles": roles, "parts": all_parts}
    with open(os.path.join(root, "data/ui-skin/skin.json"), "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print("roles:", len(roles), "parts:", len(all_parts))
    for k, v in roles.items():
        print(" ", k, v["kind"])


if __name__ == "__main__":
    main()
