import type { App as ClientApp, OS } from "../data";
import type { Strings } from "../i18n";

// Pure helpers for search, addresses and release files. They have no React dependency,
// so `npm test` can check them directly with the Node test runner.

// An app counts as open source when its price line says so in English ("Free · Open source").
export function isOpenSource(app: Pick<ClientApp, "priceEn">) {
  return /open source/i.test(app.priceEn);
}
// Apps that joined the directory in the last NEW_DAYS days carry a "New" badge and have their
// own source filter. The date is the `added` field in data.ts; apps without it are never new.
export const NEW_DAYS = 45;
export function isNewInDirectory(app: Pick<ClientApp, "added">, now = Date.now()) {
  if (!app.added) return false;
  const time = Date.parse(app.added);
  return Number.isFinite(time) && now - time >= 0 && now - time <= NEW_DAYS * 864e5;
}
// The saved star list can name an app that later left the catalog (NekoBox). Keep only names
// that still exist, in the saved order and once each. The old code used the raw list for the
// "Starred 2 of 3" counter and the move buttons, so a removed app left a ghost slot: the detail
// page over-counted and the last real favorite could still swap places with the ghost.
export function liveFavorites(favorites: string[], apps: { name: string }[]) {
  const known = new Set(apps.map((app) => app.name));
  const seen = new Set<string>();
  return favorites.filter((name) => {
    if (!known.has(name) || seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

export const SITE_BASE = "https://matrixteam.cv/vpn-directory/";

// Help and UI text is free to copy. The copy guard and the right-click guard share this list, so
// a panel that is safe to copy never loses its context menu either.
export const FREE_COPY_SELECTOR =
  "input, textarea, select, [data-allow-copy], .intro-card, .tips-panel, .install-guide, .guide-strip, .site-footer, .empty-state, .not-found, .alert, .availability-note, .pinned-note";
// Right-click stays available on links and buttons as well: their own menu (open in new tab,
// copy link address) is not protected catalog content.
export const CONTEXT_ALLOW_SELECTOR = `${FREE_COPY_SELECTOR}, a[href], button`;

// Public address of an app page. The canonical link, og:url and the structured data all use
// it, so a shared app link points to the app page and not to the directory root.
export function appShareUrl(name: string) {
  return `${SITE_BASE}#/apps/${encodeURIComponent(slugify(name))}`;
}

// Open Graph locale tags follow the page language. Persian is the default and English is the
// alternate; they swap when the visitor switches language.
export function localeTags(lang: "fa" | "en") {
  return lang === "fa" ? { locale: "fa_IR", alternate: "en_US" } : { locale: "en_US", alternate: "fa_IR" };
}

export function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// The link of an app page. When the catalog is filtered by one operating system, the link
// carries that OS as `?os=` so the app page opens on the tab the visitor was browsing.
export function appHref(app: Pick<ClientApp, "name">, osHint?: OS | "all") {
  const base = `#/apps/${slugify(app.name)}`;
  return osHint && osHint !== "all" ? `${base}?os=${osHint}` : base;
}

// OS keys used in the app address (`?os=`) and in the last-visit record. A hand-typed or
// re-shared link can differ in case or use a common short name (?os=IOS, ?os=mac, ?os=win);
// map those to the canonical key before the app page checks it against its own tabs.
export function normalizeOsHint(raw: string): OS | "" {
  // Spaces, dashes and underscores are ignored, so "Apple TV" and "harmony-os" resolve too.
  const key = raw.trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (!key) return "";
  // Every OS key of the catalog must be listed here. tvOS and HarmonyOS were missing, so a
  // shared link like ?os=tvos or ?os=harmony was dropped and the page opened another tab.
  const aliases: Record<string, OS> = {
    android: "android",
    ios: "ios",
    iphone: "ios",
    ipad: "ios",
    ipod: "ios",
    windows: "windows",
    win: "windows",
    win64: "windows",
    macos: "macos",
    mac: "macos",
    osx: "macos",
    darwin: "macos",
    linux: "linux",
    openwrt: "openwrt",
    router: "router",
    tvos: "tvos",
    appletv: "tvos",
    tv: "tvos",
    harmony: "harmony",
    harmonyos: "harmony",
    huawei: "harmony",
  };
  return aliases[key] ?? "";
}

export function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[\u064A\u0649]/g, "ی")
    .replace(/\u0643/g, "ک")
    .replace(/[\u200c\u200d\u200e\u200f\u0640]/g, "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u066B\u066C\u060C,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
// Edit distance (Damerau, adjacent swap counts once) with rolling rows. "v2ryang" is one swap from "v2rayng".
export function editDistance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prevPrev: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let best = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, prevPrev[j - 2] + 1);
      row[j] = best;
    }
    prevPrev = prev;
    prev = row;
  }
  return prev[b.length];
}
// A typo fallback: "v2ryang" or "hidify" still finds v2rayNG or Hiddify. A word of 4+ letters may be
// off by one letter, a longer word by two. Words shorter than 4 letters must match exactly.
export function isNearToken(token: string, haystack: string) {
  if (token.length < 4) return haystack.includes(token);
  const limit = token.length >= 8 ? 2 : 1;
  // Words are split on Unicode letters and digits, not only a-z0-9: the old ASCII-only split
  // dropped every Persian word, so a one-letter Persian typo ("هدیفای" for "هیدیفای") never
  // reached editDistance while its Latin twin ("hidify") did.
  return haystack
    .split(/[^\p{L}\p{N}+]+/u)
    .some((word) => word && editDistance(token, word) <= limit);
}
// True when the whole query appears as typed inside the text, after the same normalization the
// catalog search uses. The catalog uses it to tell a direct hit from a typo-tolerant hit, so the
// page must tell the visitor "closest spelling shown" instead of silently showing a surprise.
export function queryMatchesLiterally(text: string, query: string) {
  const term = normalize(query).replace(/ /g, "");
  return Boolean(term) && normalize(text).replace(/ /g, "").includes(term);
}
// Score a match so the best result comes first: name > alias > category/core > description.
export function searchScore(app: ClientApp, term: string) {
  if (!term) return 0;
  const flat = term.replace(/ /g, "");
  const name = normalize(app.name);
  const tests: [number, string][] = [
    [100, name],
    [80, normalize(app.fa)],
    [70, normalize(app.alias || "")],
    [50, normalize(`${app.core} ${app.coreEn}`)],
    [30, normalize(`${app.desc} ${app.descEn}`)],
  ];
  for (const [points, value] of tests) {
    if (!value) continue;
    const flatValue = value.replace(/ /g, "");
    if (flatValue === flat) return points + 20;
    if (flatValue.includes(flat)) return points + (flatValue.startsWith(flat) ? 10 : 0);
  }
  return 1;
}

export type CatalogSortMode = "default" | "name" | "platforms" | "direct" | "starred" | "recent";
// A search term ranks results by match quality only in the default sort. Any explicit sort the
// visitor picked (for example A-Z) must win while the search box has text; before this, the A-Z
// option was ignored during a search and the results stayed in match-score order.
export function searchRanksByScore(sort: CatalogSortMode) {
  return sort === "default";
}

// The tab an app page opens on. A shared or bookmarked `?os=` wins when the app really renders
// that tab; otherwise the visitor's own OS is used, then the OpenWrt tab for a Linux visitor on
// an app with no Linux tab (OpenWrt packages are built and flashed from a Linux desktop), then
// the first rendered tab. Only rendered tabs are valid: merged apps (openwrt + router) show a
// single OpenWrt tab, so `?os=router` must fall back instead of leaving every tab unselected.
export function pickDetailOs(renderedOs: OS[], initialOs: string, visitor: OS | null, rawOs: OS[]): OS {
  if (initialOs && renderedOs.includes(initialOs as OS)) return initialOs as OS;
  if (visitor && renderedOs.includes(visitor)) return visitor;
  if (visitor === "linux" && renderedOs.includes("openwrt")) return "openwrt";
  if (renderedOs.length) return renderedOs[0];
  return rawOs[0];
}

// "Clash.Verge_1.2.3_x64-setup.exe" → "x64-setup.exe": drop the app-name and the version
// segment. The version already has its own column on the row, so repeating it in the name
// only added noise.
export function shortFileName(filename: string) {
  // Strip the app name only when it is followed by a version segment (`Name_1.2.3_rest`). The old
  // pattern cut everything up to the first underscore, so in hyphen-named files the underscore
  // inside `x86_64` was taken as the separator and the architecture was lost:
  // "NekoBox-1.4.2-x86_64.apk" became "64.apk" and "Clash.Verge-2.6.0-1.x86_64.rpm" became "64.rpm".
  // Folders like "Happ_beta.apk" also kept their full name now, because "beta" is not a version.
  const base = filename
    // "(?<!x86)" keeps "dae-linux-x86_64_v2_sse.deb" whole: "_64_" there is the architecture, not a version.
    .replace(/^[^_]+(?<!x86)_\d+(?:\.\d+)*_/, "")
    .replace(/^\d+(?:\.\d+)*_/, "");
  // An arch-neutral tail alone ("all.ipk", "noarch.rpm") says nothing: OpenWrt translation
  // packages like "luci-i18n-passwall2-fa_26.12.1_all.ipk" all collapsed to "all.ipk" and the
  // language disappeared from every row. Keep the full name in that case.
  if (/^(?:all|noarch|any)\.[a-z0-9]+$/i.test(base)) return filename;
  return base.length >= 6 && base.length < filename.length ? base : filename;
}

export function fileFormat(filename: string) {
  const n = filename.toLowerCase();
  if (n.endsWith(".apk")) return "APK";
  if (n.endsWith(".exe")) return "EXE";
  if (n.endsWith(".msix")) return "MSIX";
  if (n.endsWith(".msi")) return "MSI";
  if (n.endsWith(".dmg")) return "DMG";
  if (n.endsWith(".pkg")) return "PKG";
  if (n.endsWith(".deb")) return "DEB";
  if (n.endsWith(".rpm")) return "RPM";
  if (n.endsWith(".appimage")) return "APP";
  if (n.endsWith(".ipk")) return "IPK";
  if (n.endsWith(".hap")) return "HAP";
  if (n.endsWith(".zip")) return "ZIP";
  if (n.endsWith(".pkg.tar.zst") || n.endsWith(".zst")) return "ZST";
  // .app.tar.gz must be tested before .tar.gz, or the more specific branch can never match
  // and an app bundle inside a tarball is labeled as a plain tarball.
  if (n.endsWith(".app.tar.gz")) return "APP";
  if (n.endsWith(".tar.gz")) return "TGZ";
  // xz tarballs (NaiveProxy, many Linux and OpenWrt builds) were labeled FILE.
  if (n.endsWith(".tar.xz") || n.endsWith(".txz")) return "TXZ";
  if (n.endsWith(".7z")) return "7Z";
  // Release files also come as signatures, checksums and updater metadata. Name them, so the
  // badge never says FILE for a file the user can read.
  if (n.endsWith(".sig") || n.endsWith(".asc")) return "SIG";
  if (n.endsWith(".sha256") || n.endsWith(".sha512") || n.endsWith(".sha1") || n.endsWith(".md5")) return "SUM";
  if (n.endsWith(".yml") || n.endsWith(".yaml")) return "YML";
  if (n.endsWith(".json")) return "JSON";
  if (n.endsWith(".txt")) return "TXT";
  if (n.endsWith(".ps1")) return "PS1";
  if (n.endsWith(".sh")) return "SH";
  return "FILE";
}
// A release can list a checksum or signature file next to the build. The row then offers the
// file name for copying, so the user can compare it with the downloaded file.
export function isChecksumFile(filename: string) {
  // The optional trailing "sum"/"sums" covers the bare block-tool names (SHA256SUMS, MD5SUMS,
  // and the same with .txt); without it the most common checksum file name is not recognized.
  return /(?:sha(?:1|256|512)(?:sums?)?|md5(?:sums?)?|checksums?|sig|asc)(?:\.(?:txt|sum|json))?$/i.test(filename.trim());
}
const PREVIEW_NAME = /(?:beta|alpha|nightly|unsigned|(?:^|[-_. ])rc(?:[-_.0-9]|$))/;
// Pick one name from the candidates: the lowest priority score wins, and a tie goes to the first
// file in the release, so the same file is recommended on every render.
function pickLowest(candidates: string[], score: (name: string) => number) {
  let best = "";
  let bestScore = Infinity;
  for (const name of candidates) {
    const value = score(name);
    if (value < bestScore) {
      best = name;
      bestScore = value;
    }
  }
  return best;
}
// A release can list several archive builds of the same app in one OS tab, so every OS must pick
// exactly one recommended row. Before this, Windows tagged every x64 installer (Clash Party
// showed four recommended rows, Hiddify showed both an EXE and an MSIX, Hysteria showed an AVX
// and a plain build) and macOS tagged every universal/arm64 file (Karing showed a DMG and a PKG,
// Clash Party showed a Catalina and a macOS PKG, sing-box showed a PKG and a tar.gz).
export function isRecommendedFile(filename: string, os: OS, allFiles: { name: string }[]) {
  const n = filename.toLowerCase();
  if (PREVIEW_NAME.test(n)) return false;
  const stable = allFiles.map((f) => f.name.toLowerCase()).filter((name) => !PREVIEW_NAME.test(name));
  if (os === "android") {
    // A plain APK has no architecture token: one build that runs on every phone. Releases like
    // Happ (Happ.apk) and Lantern (lantern-installer.apk) ship only that file, so the old rule
    // (universal or arm64 only) left the whole Android tab with no recommended row at all.
    const isPlain = (name: string) =>
      name.endsWith(".apk") && !/(?:arm|aarch|x86|amd|universal|64|32)/.test(name.slice(0, -4));
    const isArm64 = (name: string) => name.includes("arm64") || name.includes("aarch64");
    // Bettbox ships both "android-universal.apk" and "android-standard-universal.apk", so the
    // old universal test tagged two rows at once. Only the first build of each kind wins.
    const firstUniversal = stable.find((name) => name.includes("universal"));
    if (firstUniversal) return firstUniversal === n;
    const firstArm64 = stable.find(isArm64);
    if (firstArm64) return firstArm64 === n;
    // No architecture is named: recommend the first plain APK only.
    const firstPlain = stable.find(isPlain);
    return Boolean(firstPlain) && firstPlain === n;
  }
  if (os === "windows") {
    // A release often ships an ARM64 installer next to the x64 one. The old check took any
    // "64" in the name, so "...-arm64-setup.exe" also got the recommended badge and a Windows
    // x64 user saw several "recommended" rows, one of them for the wrong processor. Now an x64
    // installer wins and ARM64 is only recommended when the release has no x64 build at all.
    const isInstaller = (name: string) => name.endsWith(".exe") || name.endsWith(".msi") || name.endsWith(".msix");
    const isArchive = (name: string) => /\.(?:zip|7z|rar|tar\.gz)$/.test(name);
    const isArm = (name: string) => /arm64|aarch64/.test(name);
    const has64 = (name: string) =>
      name.includes("x64") || name.includes("win64") || name.includes("amd64") || name.includes("64");
    // 32-bit builds are never recommended while a 64-bit build exists: "-86-", "-32.", "-386.".
    // "x86_64" / "x86-64" is 64-bit: drop it first, or "shadowsocks-v1.25.0.x86_64-pc-windows-msvc.zip"
    // reads as a 32-bit build and the release gets no recommended row.
    const is32 = (name: string) =>
      /(?:^|[^a-z0-9])(?:32|86|386|x86)(?:[^a-z0-9]|$)/.test(name.replace(/x86[_-]64/g, "x64"));
    // Helper builds, legacy builds, Go-version variants and MSIX lose to the plain build.
    const rank = (name: string) => {
      let score = 0;
      if (/(?:updater|core|fixed|compatible|avx|win7|legacy|go1\d\d)/.test(name)) score += 10;
      // Rust releases ship a MinGW (-gnu) and an MSVC build of the same app; MSVC is the native one.
      if (/[-_.]gnu(?:[-_.]|$)/.test(name)) score += 1;
      if (name.endsWith(".msix")) score += 4;
      else if (name.endsWith(".msi")) score += 2;
      return score;
    };
    // Tiers, best first: x64 installer, plain installer without an architecture token, x64
    // archive, ARM64 installer, ARM64 archive, plain archive. The old rule stopped after the
    // installers, so a release that ships only ZIP/7z builds (v2rayN, Xray-core, Mihomo, Nekoray,
    // GUI.for.SingBox, GUI.for.Clash, Netch, GoodbyeDPI, Shadowsocks) or an installer without an
    // architecture token (lantern-installer.exe, Throne-windows-universal-installer.exe) showed
    // no recommended row in its Windows tab at all. An x64 archive beats an ARM64 installer so
    // an x64 user is never sent to a build for the wrong processor.
    const x64Installers = stable.filter((name) => isInstaller(name) && !isArm(name) && has64(name));
    if (x64Installers.length) return pickLowest(x64Installers, rank) === n;
    const plainInstallers = stable.filter((name) => isInstaller(name) && !isArm(name) && !has64(name) && !is32(name));
    if (plainInstallers.length) return pickLowest(plainInstallers, rank) === n;
    const x64Archives = stable.filter((name) => isArchive(name) && !isArm(name) && has64(name) && !is32(name));
    if (x64Archives.length) return pickLowest(x64Archives, rank) === n;
    const armInstallers = stable.filter((name) => isInstaller(name) && isArm(name));
    if (armInstallers.length) return pickLowest(armInstallers, rank) === n;
    const armArchives = stable.filter((name) => isArchive(name) && isArm(name));
    if (armArchives.length) return pickLowest(armArchives, rank) === n;
    const plainArchives = stable.filter((name) => isArchive(name) && !is32(name));
    return pickLowest(plainArchives, rank) === n;
  }
  if (os === "macos") {
    // When the release names an architecture, recommend that build. When it does not (an
    // installer-only release like Hiddify-MacOS-Installer.pkg or lantern-installer.dmg), fall
    // back to the native installer (.dmg or .pkg) so the macOS panel is not left with no
    // recommended row at all; a release with only archives still recommends its first archive.
    const hasExplicitArch = stable.some((name) => /universal|arm64|aarch64/.test(name));
    const native = stable.filter((name) => name.endsWith(".dmg") || name.endsWith(".pkg"));
    const candidates = hasExplicitArch ? stable.filter((name) => /universal|arm64|aarch64/.test(name)) : native;
    // A DMG beats its PKG twin, a PKG beats an archive (.zip/.tar.gz), and a plain build beats a
    // legacy or fixed variant.
    const rank = (name: string) => {
      let score = 0;
      if (/\.(?:zip|tar\.gz|tgz|7z|zst)$/.test(name)) score += 8;
      if (name.endsWith(".pkg")) score += 2;
      if (/(?:standard|compatible|catalina|legacy|fixed)/.test(name)) score += 5;
      return score;
    };
    const best = pickLowest(candidates.length ? candidates : stable, rank);
    return Boolean(best) && best === n;
  }
  if (os === "linux") {
    // Linux releases ship several package formats for two main architectures. A .deb package
    // is the most common desktop install, then RPM, then AppImage; plain archives come last.
    // A package with no architecture token (lantern-installer.deb, lantern-installer.rpm) is
    // the portable fallback. The old rule stopped at the three desktop OSes above, so every
    // Linux tab (23 apps) had no recommended row at all.
    const isPackage = (name: string) => /\.(?:deb|rpm|appimage|pkg\.tar\.zst|apk)$/.test(name);
    const isArchive = (name: string) => /\.(?:zip|7z|rar|tar\.(?:gz|xz|zst|bz2)|tgz|txz)$/.test(name);
    const isArm = (name: string) => /arm64|aarch64/.test(name);
    const isArm32 = (name: string) => /armhf|armhfp|armv7|arm32|armel/.test(name);
    // Other 64-bit CPUs (LoongArch, RISC-V, MIPS, PowerPC) are not the x64 or arm64 build.
    const isOtherArch = (name: string) => /loong|riscv|mips|ppc|s390/.test(name);
    // "loong64" and "riscv64" contain "64", so drop them before looking for an x64 token.
    // "v2rayN-linux-64.deb" and "dae-linux-x86_64.deb" both count as x64.
    const hasX64 = (name: string) =>
      /(?:x64|amd64|x86_64|(?:^|[^a-z0-9])64(?:[^a-z0-9]|$))/.test(
        name.replace(/arm64|aarch64|loong64|riscv64/g, " "),
      );
    const is32 = (name: string) =>
      isArm32(name) || /(?:^|[^a-z0-9])(?:32|86|386|x86)(?:[^a-z0-9]|$)/.test(name.replace(/x86_64/g, "x64"));
    const rank = (name: string) => {
      let score = 0;
      if (isArchive(name)) score += 8;
      if (/\.rpm$/.test(name)) score += 2;
      if (/\.appimage$/.test(name)) score += 1;
      if (/\.(?:apk|pkg\.tar\.zst)$/.test(name)) score += 2;
      // Helper, legacy and microarchitecture builds lose to the plain package.
      if (/(?:updater|core|fixed|compatible|avx|win7|legacy|go1\d\d|sse|standard)/.test(name)) score += 10;
      if (/(?:^|[-_.])cli(?:[-_.]|$)/.test(name)) score += 1;
      // A glibc build runs on the most distributions; musl and Android cross-builds lose.
      if (/musl/.test(name)) score += 1;
      if (/android/.test(name)) score += 10;
      // x86-64-v2/v3 need a newer CPU than the baseline v1 build.
      if (/[-_.]v[23](?:[-_.]|$)/.test(name)) score += 2;
      // A position-independent variant ("v2ray-linux-64-pie.zip") loses to the plain build.
      if (/[-_.]pie(?:[-_.]|$)/.test(name)) score += 1;
      return score;
    };
    const x64Packages = stable.filter((name) => isPackage(name) && !isArm(name) && !isOtherArch(name) && hasX64(name) && !is32(name));
    if (x64Packages.length) return pickLowest(x64Packages, rank) === n;
    const plainPackages = stable.filter((name) => isPackage(name) && !isArm(name) && !isOtherArch(name) && !hasX64(name) && !is32(name));
    if (plainPackages.length) return pickLowest(plainPackages, rank) === n;
    const armPackages = stable.filter((name) => isPackage(name) && isArm(name));
    if (armPackages.length) return pickLowest(armPackages, rank) === n;
    const x64Archives = stable.filter((name) => isArchive(name) && !isArm(name) && !isOtherArch(name) && hasX64(name) && !is32(name));
    if (x64Archives.length) return pickLowest(x64Archives, rank) === n;
    const plainArchives = stable.filter((name) => isArchive(name) && !isArm(name) && !isOtherArch(name) && !hasX64(name) && !is32(name));
    if (plainArchives.length) return pickLowest(plainArchives, rank) === n;
    const armArchives = stable.filter((name) => isArchive(name) && isArm(name));
    return pickLowest(armArchives, rank) === n;
  }
  if (os === "openwrt") {
    // OpenWrt releases list packages for many router CPUs plus a translation companion
    // (luci-i18n-*). The old rule had no OpenWrt branch, so every OpenWrt tab (OpenClash,
    // PassWall, Open-Box, sing-box) had no recommended row at all. Prefer the arch-neutral
    // _all package, then x86_64, then aarch64; prefer the opkg .ipk package over the newer
    // .apk package, and never recommend a translation package.
    const rank = (name: string) => {
      let score = 0;
      if (name.endsWith(".apk")) score += 1;
      if (/_all(?:\.|_|$)/.test(name)) score += 0;
      else if (/x86_64|x64|amd64/.test(name)) score += 0.2;
      else if (/aarch64|arm64/.test(name)) score += 0.4;
      else score += 0.6;
      if (/i18n/.test(name)) score += 10;
      if (/(?:updater|fixed|compatible|go1\d\d)/.test(name)) score += 5;
      // Prefer the package of the newest OpenWrt branch named in the file (23.05-24.10 over 22.03).
      const branch = name.match(/(?:^|[-_])(\d{2}\.\d{2})(?=[-+_]|$)/);
      if (branch) score -= Math.min(Number(branch[1]), 40) * 0.01;
      return score;
    };
    return pickLowest(stable, rank) === n;
  }
  return false;
}
// Put the recommended file on top of its OS tab, so the best download is the first row. Before
// this the row with the «recommended» badge could sit deep in a long release list (v2rayN row 3,
// Mihomo row 12) and on a phone it stayed below the fold. The other rows keep their order.
export function recommendedFirst<T extends { name: string }>(files: T[], os: OS): T[] {
  const index = files.findIndex((file) => isRecommendedFile(file.name, os, files));
  if (index <= 0) return files;
  return [files[index], ...files.slice(0, index), ...files.slice(index + 1)];
}
// An empty file search in one OS tab is not a dead end: the same term often matches files of
// another tab of the same app (typing "deb" on the Windows tab of Hiddify). Return the other
// tabs that have matches and how many, so the empty state can offer a one-click switch. Direct
// download rows count too, so a term that matches only a direct link of another tab is offered
// as well (the old code looked at release files only and stayed silent).
export function otherTabMatches(
  groups: { os: OS; files: { name: string; tag?: string; label?: string }[] }[],
  currentOs: OS,
  query: string,
  t: Strings,
) {
  if (!normalize(query.trim())) return [];
  const found: { os: OS; count: number }[] = [];
  for (const group of groups) {
    if (group.os === currentOs) continue;
    const count = group.files.filter((file) => fileMatchesQuery(file.name, file.tag || "", file.label || "", query, t)).length;
    if (count > 0) found.push({ os: group.os, count });
  }
  return found;
}
// The file search box is shown when a tab has more than two rows, so a short tab stays clean.
// Release files and direct links are rows of the same list, so they are counted together: the
// old code checked each count on its own, and a tab with two release files plus one direct link
// (Orbot on Android) had three searchable rows but no search box. A carried query (the jump chip
// of round 52) must still show the box even in a two-row tab: before this, the target tab
// filtered its list to one row and labeled it "1 of 2" with no visible search box and no clear
// button, so the visitor was stuck with a hidden filter.
export function showFileSearch(fileCount: number, directCount: number, query: string) {
  return fileCount + directCount > 2 || normalize(query.trim()) !== "";
}
export function fileDescription(filename: string, releaseTag: string, t: Strings) {
  const n = filename.toLowerCase();
  const releaseChannel = `${n} ${releaseTag.toLowerCase()}`;
  const format = fileFormat(filename);
  let architecture = "";
  if (n.includes("universal")) architecture = t.archUniversal;
  else if (n.includes("arm64") || n.includes("aarch64") || n.includes("apple.pkg")) architecture = t.archArm64;
  // 32-bit ARM also comes as arm32-v5/v6/v7a, armhf, armel or a bare "-arm." build (V2Ray, NaiveProxy);
  // those rows showed no architecture at all.
  else if (/armeabi|armv[567]|arm7|arm32|armhf|armel|[-_.]arm[-_.]/.test(n)) architecture = t.archArm32;
  // "v2ray-linux-64-pie.zip": a bare 64 followed by another segment is the x64 build too.
  else if (n.includes("x86_64") || n.includes("x64") || n.includes("amd64") || n.includes("intel.pkg") || /[-_]64[-_.]/.test(n))
    architecture = t.archX64;
  else if (n.includes("x86") || n.includes("win32") || /[-_]32[-_.]/.test(n)) architecture = t.archX86;
  const isPreview = /(?:beta|alpha|nightly|(?:^|[-_. ])rc(?:[-_.0-9]|$))/.test(releaseChannel);
  const notes = [
    architecture,
    n.includes("portable") ? t.archPortable : "",
    isPreview ? t.archPreview : "",
    n.includes("unsigned") ? t.archUnsigned : "",
  ].filter(Boolean);
  return `${format} ${notes.length ? `· ${notes.join(" · ")}` : `· ${t.fileGeneric}`}`;
}

// Search inside the download panel of one app. It checks every field the row shows: the file
// name, the release version/tag (the version column), an optional link label, the format badge
// and the short description. Typing "4.8.17" for a row that shows version 4.8.17 must find it.
export function fileMatchesQuery(filename: string, releaseTag: string, label: string, query: string, t: Strings) {
  const term = normalize(query.trim());
  if (!term) return true;
  const haystack = normalize(
    `${filename} ${releaseTag} ${label} ${fileFormat(filename)} ${fileDescription(filename, releaseTag, t)}`,
  );
  return haystack.includes(term);
}

// Where a horizontal tab strip hides tabs: true means that edge must fade. `max` is the total
// hidden width (scrollWidth - clientWidth) and `scrolled` is the distance from the start edge.
export function tabFadeEdges(max: number, scrolled: number) {
  if (max <= 1) return { start: false, end: false };
  return { start: scrolled > 8, end: max - scrolled > 8 };
}
