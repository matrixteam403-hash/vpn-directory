"""Create a static snapshot of official GitHub release downloads.

No GitHub API key is required. Direct links are version-pinned on purpose;
release pages remain available in the UI for users who want newer builds.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import unquote
import json
import re
import requests
from bs4 import BeautifulSoup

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


def scrape(task):
    name, repo_url, supported = task
    latest = requests.get(repo_url.rstrip('/') + '/latest', headers=HEADERS, timeout=30)
    if latest.status_code != 200 or '/releases/tag/' not in latest.url:
        return name, None, 'no stable release'
    root, tag_encoded = latest.url.split('/releases/tag/', 1)
    tag = unquote(tag_encoded.split('?', 1)[0])
    expanded = requests.get(root + '/releases/expanded_assets/' + tag_encoded, headers=HEADERS, timeout=30)
    expanded.raise_for_status()
    html = BeautifulSoup(expanded.text, 'html.parser')
    items = []
    for a in html.select('a[href*="/releases/download/"]'):
        href = a.get('href', '')
        filename = unquote(href.rsplit('/', 1)[-1])
        platform = classify(filename, supported)
        if platform:
            items.append({'platform': platform, 'name': filename, 'url': 'https://github.com' + href})
    # Keep a broad choice without swamping the interface with obscure builds.
    chosen = []
    for platform in ('android', 'windows', 'macos', 'linux', 'openwrt', 'harmony'):
        matches = sorted([a for a in items if a['platform'] == platform], key=asset_priority)
        chosen.extend(matches[:9])
    if not chosen:
        return name, None, 'no usable install assets'
    # The release date comes from the GitHub API, never from a guess. If the API fails,
    # the field is left out and the interface hides the date.
    published = None
    try:
        repo_path = '/'.join(repo_url.split('/releases')[0].split('github.com/', 1)[1].split('/')[:2])
        api = requests.get(f'https://api.github.com/repos/{repo_path}/releases/latest',
                           headers={**HEADERS, 'Accept': 'application/vnd.github+json'}, timeout=30)
        if api.ok:
            data = api.json()
            if data.get('tag_name') in (tag, 'v' + tag) or tag in (data.get('tag_name') or ''):
                published = data.get('published_at')
    except Exception:
        published = None
    release = {'tag': tag, 'releaseUrl': latest.url, 'assets': chosen}
    if published:
        release['publishedAt'] = published
    return name, release, f'{tag}: {len(chosen)} files' + ('' if published else ' (no date)')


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
