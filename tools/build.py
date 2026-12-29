#!/usr/bin/env python3
"""Builds the resource pack: one zip for every target in pack.json, in build/.

    python3 tools/build.py              every target
    python3 tools/build.py 26.4 1.19.2  only these

Needs nothing but Python 3.8 or newer.
"""
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'pack'
OUTPUT = ROOT / 'build'
LANG = 'assets/minecraft/lang/en_us.json'

# Minecraft reads the supported versions from different fields over time:
# - up to 1.20.1 there is only pack_format
# - 1.20.2 (format 18) to 1.21.8 (format 64) read supported_formats
# - 1.21.9 (format 69) and newer read min_format and max_format, and refuse supported_formats in a pack that is only
#   for them. They also refuse a range that starts below format 15, which is why 1.19.x gets files of its own.
LAST_OLD_FORMAT = 64
FIRST_RANGE_FORMAT = 15


def config():
    return json.loads((ROOT / 'pack.json').read_text(encoding='utf-8'))


def file_name(pack, target):
    return f"{pack['name'].lower()}-v{pack['version']}-{target['id']}.zip"


def mcmeta(pack, target):
    first, last = target['formats']
    if first > last:
        raise SystemExit(f"{target['id']}: formats go from low to high")
    if first < last and first < FIRST_RANGE_FORMAT:
        raise SystemExit(f"{target['id']}: a range can't start below format {FIRST_RANGE_FORMAT}, give this version its own target")
    section = {'pack_format': first}
    if last > first and first <= LAST_OLD_FORMAT:
        section['supported_formats'] = [first, last]
    if last > LAST_OLD_FORMAT:
        section['min_format'] = first
        section['max_format'] = last
    section['description'] = pack['description']
    return {'pack': section}


def dump(data, ascii=False):
    return (json.dumps(data, indent=2, ensure_ascii=ascii) + '\n').encode('utf-8')


def contents(pack, target):
    """Everything that goes into the zip of one target: {path: bytes}."""
    files = {path.relative_to(SOURCE).as_posix(): path.read_bytes() for path in SOURCE.rglob('*') if path.is_file()}
    lang = json.loads(files[LANG])
    unknown = set(target.get('lang', {})) - set(lang)
    if unknown:
        raise SystemExit(f"{target['id']}: {', '.join(sorted(unknown))} isn't in {LANG}")
    files[LANG] = dump({**lang, **target.get('lang', {})})
    files['pack.mcmeta'] = dump(mcmeta(pack, target), ascii=True)
    files['LICENSE'] = (ROOT / 'LICENSE').read_bytes()
    return files


def build(pack, target):
    OUTPUT.mkdir(exist_ok=True)
    path = OUTPUT / file_name(pack, target)
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as out:
        for name, data in sorted(contents(pack, target).items()):
            # A fixed date, so the same source always gives the same file
            info = zipfile.ZipInfo(name, (2022, 12, 2, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            out.writestr(info, data)
    return path


def pick(pack, wanted):
    """The targets with these IDs, or all of them."""
    known = [target['id'] for target in pack['targets']]
    unknown = [name for name in wanted if name not in known]
    if unknown:
        raise SystemExit(f"There is no target called {', '.join(unknown)}. Pick from {', '.join(known)}.")
    return [target for target in pack['targets'] if not wanted or target['id'] in wanted]


def main():
    pack = config()
    for target in pick(pack, sys.argv[1:]):
        path = build(pack, target)
        print(f"{path.relative_to(ROOT)}  Minecraft {', '.join(target['minecraft'])}")


if __name__ == '__main__':
    main()
