from pathlib import Path

specs = {
    'map003': ('map003-overview.svg', 'all', '#6c8f68', '<path d="M360 1450 Q650 1110 900 1350 T1510 720"/><path d="M430 560 Q700 740 970 520 T1650 1080"/>'),
    'map004': ('map004-tajima-overlay.svg', 'tajima', '#82a9b5', '<path d="M420 420 Q700 520 970 420"/><path d="M550 680 l100 -160 100 160 110 -180 120 180"/>'),
    'map005': ('map005-tamba-overlay.svg', 'tamba', '#9b7b55', '<path d="M720 980 q100 -150 200 0 t200 0"/><circle cx="900" cy="800" r="60"/><circle cx="1100" cy="760" r="50"/>'),
    'map006': ('map006-harima-overlay.svg', 'harima', '#c27b6c', '<path d="M380 1360 Q720 1260 1080 1450 T1690 1340"/><path d="M1350 650 l90 120 90 -120"/>'),
    'map007': ('map007-settsu-overlay.svg', 'settsu', '#b48655', '<path d="M1320 560 l160 80 -130 80 180 90"/><path d="M1430 460 v420"/>'),
    'map008': ('map008-awaji-overlay.svg', 'awaji', '#b97959', '<path d="M980 1320 q100 100 200 0"/><path d="M1040 1380 q100 90 200 0"/><path d="M1080 1500 l70 -100 70 100"/>'),
}

for folder, (name, region, color, art) in specs.items():
    Path('assets/maps', folder).mkdir(parents=True, exist_ok=True)
    target = Path('assets/maps', folder, name)
    use = ''.join(f'<use href="../map002.svg#{r}" opacity=".18"/>' for r in ('tajima','tamba','harima','settsu','awaji')) if region == 'all' else f'<use href="../map002.svg#{region}" opacity=".22"/>'
    target.write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 2048" fill="none"><title>{folder} decorative map layer</title><desc>Decorative layer registered to MAP002 geometry.</desc><g fill="{color}" stroke="{color}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round">{use}{art}</g></svg>\n''', encoding='utf-8')
    print(target)
