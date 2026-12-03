"""Prepare a self-contained, offline baking page from classic MDX and BLP sources."""
from pathlib import Path
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor
import base64, json, struct, subprocess, sys

HERE = Path(__file__).resolve().parent
CACHE = Path(sys.argv[1]).resolve()
archive = json.loads((HERE / 'models.json').read_text())
SOURCE = archive['source']
models = archive['models']

def read_asset(path):
    path = path.replace('\\', '/').lower()
    dest = CACHE / 'originals' / path
    if not dest.is_file():
        dest.parent.mkdir(exist_ok=True, parents=True)
        data = subprocess.check_output(['curl', '-fLsS', '--max-time', '25', SOURCE + quote(path)])
        if ((path.endswith('.mdx') and data[:4] != b'MDLX')
                or (path.endswith('.blp') and data[:3] != b'BLP')):
            raise ValueError('Invalid original game file: ' + path)
        dest.write_bytes(data)
    return dest.read_bytes()

def textures(data):
    offset = 4
    while offset + 8 <= len(data):
        tag, size = struct.unpack_from('<4sI', data, offset)
        offset += 8
        if tag == b'TEXS':
            for start in range(offset, offset + size, 268):
                name = data[start + 4:start + 264].split(b'\0', 1)[0].decode('ascii')
                if name:
                    yield name.replace('\\', '/').lower()
        offset += size

def load(path):
    return path.lower(), read_asset(path)

with ThreadPoolExecutor(6) as pool:
    originals = dict(pool.map(load, sorted(set(models.values()))))
    deps = {name for path, data in originals.items() if path.endswith('.mdx') for name in textures(data)}
    originals.update(pool.map(load, sorted(deps)))
files = {p: base64.b64encode(data).decode('ascii') for p, data in originals.items()}
libs = [CACHE / 'node_modules/gl-matrix/gl-matrix-min.js',
        CACHE / 'node_modules/war3-model/dist/war3-model.browser.js']
def script(code):
    return '<script>' + code.replace('</script', '<\\/script') + '</script>'
html = '<!doctype html><meta charset=utf-8><title>Classic spell baker</title><button id="export">导出动画帧</button>'
html += ''.join(script(f.read_text()) for f in libs)
html += script('const modelPaths=' + json.dumps(models) + ',rawFiles=' + json.dumps(files) + ';')
html += script((HERE / 'bake.js').read_text())
(CACHE / 'baker.html').write_text(html)
print(len(models), 'effects,', len(deps), 'referenced textures')
