"""Download application artwork for the static directory.

Run from the project root. The app does not make these requests at runtime.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from io import BytesIO
from pathlib import Path
import json
import re
import requests
from bs4 import BeautifulSoup
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'app-icons'
OUT.mkdir(parents=True, exist_ok=True)
HEADERS = {'User-Agent': 'Mozilla/5.0'}


def slug(text):
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')


source = (ROOT / 'src' / 'data.ts').read_text()
names = re.findall(r'^    name: "([^"]+)', source, re.M)
html = requests.get('https://huarun.win/', timeout=30, headers=HEADERS).text
soup = BeautifulSoup(html, 'html.parser')
entries = {}
for a in soup.select('a.app-card-detail'):
    title, image = a.select_one('h2'), a.select_one('img')
    if title and image and image.get('src'):
        entries[title.get_text(strip=True)] = 'https://huarun.win' + image['src']

# These projects are not in the source directory. Their official Play Store
# pages provide app artwork; related Shadowsocks clients share the project mark.
play_ids = {
    'Orbot': 'org.torproject.android',
    'WireGuard': 'com.wireguard.android',
    'OpenVPN Connect': 'net.openvpn.openvpn',
    '1.1.1.1 / WARP': 'com.cloudflare.onedotonedotonedotone',
    'Mahsa NG': 'com.MahsaNet.MahsaNG',
    'Amnezia VPN': 'org.amnezia.vpn',
    'Proton VPN': 'ch.protonvpn.android',
    'Mullvad VPN': 'net.mullvad.mullvadvpn',
    'Windscribe': 'com.windscribe.vpn',
    'OneXray': 'net.yuandev.onexray',
    'V2Box': 'dev.hexasoftware.v2box',
}
for name, package in play_ids.items():
    try:
        page = BeautifulSoup(requests.get('https://play.google.com/store/apps/details', params={'id': package}, headers=HEADERS, timeout=20).text, 'html.parser')
        meta = page.select_one('meta[property="og:image"]')
        if meta and meta.get('content'):
            entries[name] = meta['content']
    except requests.RequestException as exc:
        print('Could not get Play artwork:', name, exc)

for name in ('Shadowsocks Windows', 'ShadowsocksX-NG', 'shadowsocks-rust'):
    entries[name] = entries['Shadowsocks Android']

# Official project artwork or favicons for projects outside the directory.
entries.update({
    'Hysteria': 'https://v2.hysteria.network/assets/favicon.png',
    'Mihomo': 'https://wiki.metacubex.one/assets/images.jpeg',
    'Xray-core': 'https://xtls.github.io/logo-light.svg',
    'dae': 'https://avatars.githubusercontent.com/u/126714249?v=4',
})


def download(item):
    name, url = item
    response = requests.get(url, headers=HEADERS, timeout=30)
    response.raise_for_status()
    if url.endswith('.svg'):
        filename = slug(name) + '.svg'
        (OUT / filename).write_bytes(response.content)
    else:
        image = Image.open(BytesIO(response.content)).convert('RGBA')
        image.thumbnail((256, 256), Image.Resampling.LANCZOS)
        filename = slug(name) + '.webp'
        image.save(OUT / filename, 'WEBP', quality=91, method=6)
    return name, filename

manifest = {}
with ThreadPoolExecutor(max_workers=10) as executor:
    futures = {executor.submit(download, (name, entries[name])): name for name in names if name in entries}
    for future in as_completed(futures):
        try:
            name, filename = future.result()
            manifest[name] = filename
            print('OK', name, filename)
        except Exception as exc:
            print('FAILED', futures[future], str(exc)[:160])

(ROOT / 'src' / 'icon-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print('Missing artwork:', [name for name in names if name not in manifest])
