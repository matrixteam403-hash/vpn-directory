"""Create a static snapshot of official GitHub release downloads.

Release data comes from the GitHub Releases API (releases/latest). No API key is
required; set GITHUB_TOKEN to raise the rate limit when refreshing many apps.
Direct links are version-pinned on purpose, so re-run this script to refresh them;
release pages remain available in the UI for users who want newer builds.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import quote, unquote
import json
import os
import re
import requests

ROOT = Path(__file__).resolve().parents[1]
HEADERS = {'User-Agent': 'Mozilla/5.0 (compatible; MatrixDirectory/1.0)'}
source = (ROOT / 'src' / 'data.ts').read_text()
apps = re.findall(r'  \{\n    name: "([^"]+)"(.*?)\n  \},', source, re.S)

def classify(filename, supported):
    n = filename.lower()
    if any(x in n for x in ('.sig', '.sha', '.asc', '.txt', '.json', 'checksum', 'debug', 'fdroid', 'legacy', 'source-code', '.map')):
        return None
    if n.endswith('.apk'):
        # An APK can also be an Alpine/OpenWrt package, not Android software.
        if 'openwrt' in n: return 'openwrt' if 'openwrt' in supported else None
        if 'linux' in n or 'alpine' in n: return 'linux' if 'linux' in supported else None
        if 'android' in n and 'android' not in supported: return None
        if 'android' in supported: return 'android'
        if 'openwrt' in supported and 'android' not in n: return 'openwrt'
    if n.endswith('.hap') and 'harmony' in supported: return 'harmony'
    if n.endswith('.ipk') and 'openwrt' in supported: return 'openwrt'
    if n.endswith(('.exe', '.msi', '.msix')) and 'windows' in supported: return 'windows'
    if n.endswith(('.dmg', '.pkg')) and 'macos' in supported: return 'macos'
    if 'iphoneos' in n or 'ipad' in n: return None
    if n.endswith(('.deb', '.rpm', '.appimage', '.pkg.tar.zst')) and 'linux' in supported: return 'linux'
    if n.endswith(('.zip', '.tar.gz', '.tar.xz', '.7z')):
        if any(x in n for x in ('windows', '-win', '_win', 'win64', 'win32')) and 'windows' in supported: return 'windows'
        if any(x in n for x in ('macos', 'darwin', '-mac', '_mac', 'osx')) and 'macos' in supported: return 'macos'
        if any(x in n for x in ('linux', 'debian')) and 'linux' in supported: return 'linux'
        if len(supported) == 1 and supported[0] == 'windows': return 'windows'
    return None


def asset_priority(item):
    name = item['name'].lower()
    rank = 0
    if 'universal' in name: rank -= 25
    if any(x in name for x in ('setup', 'installer')): rank -= 12
    if any(x in name for x in ('x86_64', 'x64', 'amd64')): rank -= 3 if item['platform'] == 'android' else 8
    if any(x in name for x in ('arm64', 'aarch64')): rank -= 12 if item['platform'] == 'android' else 6
    if any(x in name for x in ('portable', 'minimal')): rank += 4
    if any(x in name for x in ('old', 'debug', 'compat')): rank += 10
    return rank, name


def github_api(path):
    """GET a GitHub REST API path. GITHUB_TOKEN is optional and only raises the rate limit."""
    headers = {**HEADERS, 'Accept': 'application/vnd.github+json'}
    token = os.environ.get('GITHUB_TOKEN')
    if token:
        headers['Authorization'] = f'Bearer {token}'
    return requests.get('https://api.github.com' + path, headers=headers, timeout=30)


def scrape(task):
    """Read the newest stable release from the GitHub Releases API.

    The API returns the tag, the asset download URLs and the publish date in one
    response, so the pinned links always match the release that is current when the
    script runs. (The old HTML scrape of /releases/expanded_assets could return a
    stale asset list, which left 404 links in the manifest after a new release.)
    """
    name, repo_url, supported = task
    repo_path = '/'.join(repo_url.split('/releases')[0].split('github.com/', 1)[1].split('/')[:2])
    api = github_api(f'/repos/{repo_path}/releases/latest')
    if api.status_code == 404:
        return name, None, 'no stable release'
    api.raise_for_status()
    data = api.json()
    tag = data.get('tag_name') or ''
    if not tag or data.get('draft') or data.get('prerelease'):
        return name, None, 'no stable release'
    items = []
    for asset in data.get('assets') or []:
        filename = asset.get('name') or unquote(asset['browser_download_url'].rsplit('/', 1)[-1])
        platform = classify(filename, supported)
        if platform:
            items.append({'platform': platform, 'name': filename, 'url': asset['browser_download_url']})
    # Keep a broad choice without swamping the interface with obscure builds.
    chosen = []
    for platform in ('android', 'windows', 'macos', 'linux', 'openwrt', 'harmony'):
        matches = sorted([a for a in items if a['platform'] == platform], key=asset_priority)
        chosen.extend(matches[:9])
    if not chosen:
        return name, None, 'no usable install assets'
    release = {'tag': tag, 'releaseUrl': data.get('html_url') or f'{repo_url.rstrip("/")}/tag/{quote(tag, safe="")}', 'assets': chosen}
    # The release date comes from the GitHub API, never from a guess.
    if data.get('published_at'):
        release['publishedAt'] = data['published_at']
    return name, release, f'{tag}: {len(chosen)} files' + ('' if data.get('published_at') else ' (no date)')


tasks = []
for name, body in apps:
    # Outline publishes its current client binaries separately, not on the old releases page.
    if name == 'Outline':
        continue
    os_match = re.search(r'\bos: \[([^\]]+)\]', body)
    supported = re.findall(r'"([^"]+)"', os_match.group(1)) if os_match else []
    repos = re.findall(r'\{ kind: "github", url: "(https://github\.com/[^\"]+/releases)"', body)
    tasks.extend((name, repo, supported) for repo in repos)

manifest = {}
with ThreadPoolExecutor(max_workers=7) as executor:
    futures = {executor.submit(scrape, task): task for task in tasks}
    for future in as_completed(futures):
        task = futures[future]
        try:
            name, release, message = future.result()
            print(name, message)
            if release:
                manifest.setdefault(name, []).append(release)
        except Exception as exc:
            print(task[0], 'FAILED', str(exc)[:120])

(ROOT / 'src' / 'release-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print('Applications with pinned downloads:', len(manifest))
