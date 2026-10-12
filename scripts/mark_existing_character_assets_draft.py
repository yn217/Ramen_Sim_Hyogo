import json
from pathlib import Path

manifest = Path('data/assets/asset-manifest.json')
data = json.loads(manifest.read_text(encoding='utf-8'))
changed = []
for asset in data['assets']:
    if asset.get('group') not in {'characters', 'koharu-playful'} or asset.get('status') != 'planned':
        continue
    target = Path(asset['deliverable'])
    if target.is_file() or (target.is_dir() and any(target.iterdir())):
        asset['status'] = 'draft'
        changed.append(asset['id'])
manifest.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('marked existing character files as draft:', ', '.join(changed))
