import json
from pathlib import Path

manifest = Path('data/assets/asset-manifest.json')
data = json.loads(manifest.read_text(encoding='utf-8'))
allowed = {'backgrounds', 'ingredients', 'prepared-food', 'broths-noodles-oils'}
changed = []
for asset in data['assets']:
    if asset.get('group') not in allowed or asset.get('status') != 'planned':
        continue
    target = Path(asset['deliverable'])
    exists = target.is_file() or (target.is_dir() and any(target.iterdir()))
    if exists:
        asset['status'] = 'draft'
        changed.append(asset['id'])
manifest.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('marked', len(changed), 'existing non-character assets:', ', '.join(changed))
