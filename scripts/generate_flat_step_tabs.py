"""Generates provisional FLAT step-tab plates (no text, no 3D frame) as SVG: assets/ui-parts/step-tabs-flat/<step>-<state>.svg.

Placeholder art for the cooking screen's step tabs; not approved as final. Re-run to regenerate.
"""
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "ui-parts", "step-tabs-flat")
os.makedirs(OUT, exist_ok=True)

ICONS = {
    # simple flat glyphs drawn in a 64x64 box centred on the plate
    "recipe": '<rect x="18" y="14" width="28" height="36" rx="3" fill="none" stroke="{ink}" stroke-width="4"/><path d="M24 24h16M24 32h16M24 40h10" stroke="{ink}" stroke-width="4" stroke-linecap="round"/>',
    "cooking": '<path d="M14 28h36v8a14 14 0 0 1-14 14h-8a14 14 0 0 1-14-14z" fill="{ink}"/><path d="M10 28h44M24 16c-3 4 3 6 0 10M34 14c-3 4 3 6 0 12" stroke="{ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/>',
    "plating": '<path d="M10 28h44a22 18 0 0 1-44 0z" fill="{ink}"/><path d="M22 54h20" stroke="{ink}" stroke-width="4" stroke-linecap="round"/>',
    "tasting": '<ellipse cx="32" cy="24" rx="12" ry="10" fill="{ink}"/><path d="M32 32v22" stroke="{ink}" stroke-width="5" stroke-linecap="round"/>',
}
STATES = {
    "normal": {"plate": "#d9c29a", "edge": "#9c7a46", "ink": "#6b4a24", "bar": "none"},
    "selected": {"plate": "#f6dfae", "edge": "#b8741f", "ink": "#7a3f0c", "bar": "#e29a2b"},
}

for step, glyph in ICONS.items():
    for state, c in STATES.items():
        bar = f'<rect x="12" y="94" width="96" height="6" rx="3" fill="{c["bar"]}"/>' if c["bar"] != "none" else ""
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 104" width="120" height="104">'
            f'<rect x="4" y="4" width="112" height="84" rx="14" fill="{c["plate"]}" stroke="{c["edge"]}" stroke-width="3"/>'
            f'<g transform="translate(28 14)">{glyph.format(ink=c["ink"])}</g>{bar}</svg>'
        )
        with open(os.path.join(OUT, f"{step}-{state}.svg"), "w", encoding="utf-8") as f:
            f.write(svg)
print("written", len(os.listdir(OUT)))
