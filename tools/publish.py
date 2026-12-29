#!/usr/bin/env python3
"""Uploads the zips in build/ to CurseForge, with the changes from CHANGELOG.md.

    python3 tools/build.py
    CURSEFORGE_TOKEN=... python3 tools/publish.py              every target
    CURSEFORGE_TOKEN=... python3 tools/publish.py 26.4         only this one
    CURSEFORGE_TOKEN=... python3 tools/publish.py --dry-run    check everything, upload nothing

The token comes from https://legacy.curseforge.com/account/api-tokens, and the project from curseforge_project_id in
pack.json. A dry run also works without either of them.
"""
import argparse
import json
import os
import re
import urllib.error
import urllib.request
import uuid

from build import OUTPUT, ROOT, config, file_name, pick

API = os.environ.get('CURSEFORGE_API', 'https://minecraft.curseforge.com/api')


def call(path, token, data=None, content_type=None):
    headers = {'X-Api-Token': token, 'Accept': 'application/json', 'User-Agent': 'creppers-publish'}
    if content_type:
        headers['Content-Type'] = content_type
    try:
        with urllib.request.urlopen(urllib.request.Request(API + path, data, headers), timeout=60) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        hint = {
            401: ' Is CURSEFORGE_TOKEN still valid?',
            403: ' Is CURSEFORGE_TOKEN valid, and does its owner have access to this project?',
            404: ' Is curseforge_project_id right?',
        }.get(error.code, '')
        raise SystemExit(f"CurseForge says HTTP {error.code} to {path}.{hint}\n{error.read().decode('utf-8', 'replace')[:500]}")
    except urllib.error.URLError as error:
        raise SystemExit(f"Can't reach CurseForge: {error.reason}")


def game_versions(token):
    """The ID CurseForge has for every Minecraft version: {'1.19.2': 9366, ...}."""
    # The same version is listed several times, also for Bukkit plugins and for addons. Resource packs use the one with a
    # "Minecraft" type.
    types = {kind['id'] for kind in call('/game/version-types', token) if kind['slug'].startswith('minecraft-')}
    found = {}
    for version in call('/game/versions', token):
        if version['gameVersionTypeID'] in types:
            found.setdefault(version['name'], set()).add(version['id'])
    return found


def version_ids(target, known):
    ids = []
    for name in target['minecraft']:
        matches = known.get(name, set())
        if len(matches) != 1:
            raise SystemExit(f"CurseForge has {len(matches)} versions called {name}, expected exactly 1.")
        ids += matches
    return ids


def changelog(version):
    text = (ROOT / 'CHANGELOG.md').read_text(encoding='utf-8')
    section = re.search(rf'^## {re.escape(version)}[ \t]*\n(.*?)(?=^## |\Z)', text, re.M | re.S)
    if not section or not section.group(1).strip():
        raise SystemExit(f"CHANGELOG.md has nothing about {version} yet. Add a '## {version}' section first.")
    return section.group(1).strip()


def multipart(metadata, name, data):
    boundary = uuid.uuid4().hex
    body = (
        f'--{boundary}\r\nContent-Disposition: form-data; name="metadata"\r\n'
        f'Content-Type: application/json; charset=utf-8\r\n\r\n{json.dumps(metadata)}\r\n'
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\n'
        f'Content-Type: application/zip\r\n\r\n'
    ).encode('utf-8') + data + f'\r\n--{boundary}--\r\n'.encode('utf-8')
    return body, f'multipart/form-data; boundary={boundary}'


def label(target):
    names = target['minecraft']
    return names[0] if len(names) == 1 else f'{names[0]} - {names[-1]}'


def main():
    parser = argparse.ArgumentParser(description='Uploads the zips in build/ to CurseForge.')
    parser.add_argument('targets', nargs='*', help='IDs from pack.json, or nothing for all of them')
    parser.add_argument('--release-type', choices=['release', 'beta', 'alpha'], default='release')
    parser.add_argument('--dry-run', action='store_true', help='check everything, but upload nothing')
    args = parser.parse_args()

    pack = config()
    targets = pick(pack, args.targets)
    token = os.environ.get('CURSEFORGE_TOKEN', '').strip()
    project = pack['curseforge_project_id']
    if not args.dry_run and not token:
        raise SystemExit('Set CURSEFORGE_TOKEN to a CurseForge API token first.')
    if not args.dry_run and not project:
        raise SystemExit('Set curseforge_project_id in pack.json first. It is on the right side of the project page.')

    # Check everything before the first upload
    changes = changelog(pack['version'])
    known = game_versions(token) if token else None
    uploads = []
    for target in targets:
        path = OUTPUT / file_name(pack, target)
        if not path.is_file():
            raise SystemExit(f'{path.relative_to(ROOT)} is missing. Run tools/build.py first.')
        uploads.append((path, {
            'displayName': f"{pack['name']} {pack['version']} ({label(target)})",
            'releaseType': args.release_type,
            'changelogType': 'markdown',
            'changelog': changes,
            'gameVersions': version_ids(target, known) if known is not None else target['minecraft'],
        }))

    for path, metadata in uploads:
        if args.dry_run:
            print(f'Would upload {path.name} ({path.stat().st_size} bytes) to project {project}:')
            print(json.dumps(metadata, indent=2, ensure_ascii=False), flush=True)
            continue
        body, content_type = multipart(metadata, path.name, path.read_bytes())
        result = call(f'/projects/{project}/upload-file', token, body, content_type)
        print(f"Uploaded {path.name} as file {result['id']}", flush=True)
    if args.dry_run and known is None:
        print('Without CURSEFORGE_TOKEN, this dry run could not look up the Minecraft versions on CurseForge.')


if __name__ == '__main__':
    main()
