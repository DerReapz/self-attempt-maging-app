"""Package only the verified Mage Player web distribution for Android."""
import hashlib
import json
import os
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED


def package(root, out, version, key, track):
    if track not in ("public", "staging"):
        raise ValueError("Unknown release channel")
    if not key.startswith('sb_publishable_') or len(key) < 25:
        raise ValueError('Expected a staging publishable key')
    if not (root / 'index.html').is_file() or (root / 'mage-version.txt').read_text().strip() != str(version):
        raise ValueError('Invalid player build')
    files = sorted(p for p in root.rglob('*') if p.is_file())
    if len(files) > 1500 or sum(p.stat().st_size for p in files) > 64 * 1024**2:
        raise ValueError('Distribution exceeds Android limits')
    js = b'\n'.join(p.read_bytes() for p in files if p.suffix == '.js')
    if (b'https://ivyhhqtonrakxuttmhed.supabase.co' not in js or key.encode() not in js
            or b'idobbgtazfokwojgawmj' in js or b'sb_secret_' in js):
        raise ValueError('Unexpected backend or secret')
    out.mkdir(exist_ok=True)
    bundle = out / 'bundle.zip'
    payload = hashlib.sha256()
    with ZipFile(bundle, 'w', ZIP_DEFLATED) as archive:
        for path in files:
            name = path.relative_to(root).as_posix()
            if path.is_symlink() or '..' in name or name.startswith('.') or name.endswith('.map'):
                raise ValueError('Unexpected build path')
            data = path.read_bytes()
            archive.writestr(name, data)
            if name != 'mage-version.txt':
                payload.update(name.encode() + b'\0' + hashlib.sha256(data).digest())
    if bundle.stat().st_size > 32 * 1024**2:
        raise ValueError('Bundle exceeds Android limit')
    (out / 'latest.json').write_text(json.dumps({
        'source': os.environ['GITHUB_SHA'], 'payload': payload.hexdigest(),
        'version': version, 'channel': f'mage-player-{track}-v1',
        'sha256': hashlib.sha256(bundle.read_bytes()).hexdigest(),
    }) + '\n')


if __name__ == '__main__':
    package(Path('dist'), Path('release-web'), int(os.environ['GITHUB_RUN_ID']),
            os.environ['VITE_SUPABASE_ANON_KEY'], os.environ['TRACK'])
