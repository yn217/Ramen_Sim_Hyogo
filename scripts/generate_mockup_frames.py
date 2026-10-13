"""Generates provisional 9-slice frame art matching the mockup style (assets/ui-parts/frames/*.svg), no text:
- panel-parchment: parchment window with a carved wood border and gold inner line (palette / right panel / speech bubble)
- plate-parchment: light parchment plate with brown border (date / title plates)
- plate-dark: dark pill with gold rim (money / free-cooking label)
Placeholder art, not approved as final; re-run to regenerate. Used via CSS border-image in kitchen-stage.css.
"""
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "ui-parts", "frames")
os.makedirs(OUT, exist_ok=True)


def stud(x, y, r=5):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="#d9a441" stroke="#7a4a22" stroke-width="1.5"/>'


def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{body}</svg>'


panel = svg(192, 192,
    '<rect x="2" y="2" width="188" height="188" rx="16" fill="#6f4222" stroke="#3d2310" stroke-width="3"/>'
    '<rect x="8" y="8" width="176" height="176" rx="11" fill="none" stroke="#a87038" stroke-width="3"/>'
    '<rect x="17" y="17" width="158" height="158" rx="6" fill="#f7ecd2" stroke="#d3a64e" stroke-width="3"/>'
    '<rect x="21" y="21" width="150" height="150" rx="4" fill="none" stroke="#e5d0a2" stroke-width="1.5"/>'
    + stud(12, 12) + stud(180, 12) + stud(12, 180) + stud(180, 180))

plate_parchment = svg(192, 72,
    '<rect x="2" y="2" width="188" height="68" rx="14" fill="#8a5a2d" stroke="#4a2c14" stroke-width="3"/>'
    '<rect x="8" y="8" width="176" height="56" rx="9" fill="#f6ead0" stroke="#c99a48" stroke-width="2.5"/>'
    + stud(10, 36, 4) + stud(182, 36, 4))

plate_dark = svg(192, 72,
    '<rect x="2" y="2" width="188" height="68" rx="34" fill="#2a2119" stroke="#c9993f" stroke-width="3"/>'
    '<rect x="8" y="8" width="176" height="56" rx="28" fill="#352a20" stroke="#6e5127" stroke-width="2"/>')

for name, content in (("panel-parchment", panel), ("plate-parchment", plate_parchment), ("plate-dark", plate_dark)):
    with open(os.path.join(OUT, f"{name}.svg"), "w", encoding="utf-8") as f:
        f.write(content)
print("written", os.listdir(OUT))
