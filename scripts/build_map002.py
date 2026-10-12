import json
from pathlib import Path

src = Path('.tmp-hyogo-municipalities.geojson')
out = Path('assets/maps/map002.svg')
data = json.loads(src.read_text(encoding='utf-8'))

tajima = {'豊岡市', '養父市', '朝来市', '香美町', '新温泉町'}
tamba = {'丹波市', '丹波篠山市'}
awaji = {'洲本市', '南あわじ市', '淡路市'}
settsu = {'神戸市', '尼崎市', '西宮市', '芦屋市', '伊丹市', '宝塚市', '川西市', '三田市', '猪名川町'}

def region(name):
    if name in tajima: return 'tajima'
    if name in tamba: return 'tamba'
    if name in awaji: return 'awaji'
    if name in settsu: return 'settsu'
    return 'harima'

points = []
for f in data['features']:
    geom = f.get('geometry') or {}
    def walk(v):
        if isinstance(v[0], (int, float)):
            points.append(v)
        else:
            for x in v: walk(x)
    if geom.get('coordinates'): walk(geom['coordinates'])
minx = min(p[0] for p in points); maxx = max(p[0] for p in points)
miny = min(p[1] for p in points); maxy = max(p[1] for p in points)
pad = 40
scale = min((2048 - 2*pad)/(maxx-minx), (2048 - 2*pad)/(maxy-miny))
def xy(p):
    return ((p[0]-minx)*scale+pad, (maxy-p[1])*scale+pad)
def rings(coords):
    if not coords: return []
    if isinstance(coords[0][0], (int, float)): return [coords]
    result=[]
    for x in coords: result.extend(rings(x))
    return result

colors = {'tajima':'#8db6a0','tamba':'#b8c985','harima':'#d9a18c','settsu':'#e0b874','awaji':'#d69aa9'}
paths = {k: [] for k in colors}
for f in data['features']:
    r = region((f.get('properties') or {}).get('municipality',''))
    for ring in rings((f.get('geometry') or {}).get('coordinates', [])):
        if len(ring) < 3: continue
        d = ' '.join(('M' if i == 0 else 'L') + f'{xy(p)[0]:.2f},{xy(p)[1]:.2f}' for i,p in enumerate(ring)) + ' Z'
        paths[r].append(d)

lines = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 2048">', '<title>Hyogo five-region selectable polygons</title>', '<desc>Derived from municipality GeoJSON; region groups are Tajima, Tamba, Harima, Settsu and Awaji.</desc>']
for r in ('tajima','tamba','harima','settsu','awaji'):
    lines.append(f'<g id="{r}" data-region="{r}" fill="{colors[r]}" fill-opacity=".72" stroke="#6a4a35" stroke-width="5" stroke-linejoin="round">')
    lines.extend(f'<path d="{d}"/>' for d in paths[r])
    lines.append('</g>')
lines.append('</svg>')
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(out, len(points), {k: len(v) for k,v in paths.items()})
