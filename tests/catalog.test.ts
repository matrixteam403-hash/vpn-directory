import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { apps } from "../src/data.ts";
import { dict } from "../src/i18n.ts";
import {
  CONTEXT_ALLOW_SELECTOR,
  FREE_COPY_SELECTOR,
  SITE_BASE,
  appHref,
  appShareUrl,
  editDistance,
  fileDescription,
  fileFormat,
  fileMatchesQuery,
  isChecksumFile,
  isNewInDirectory,
  isOpenSource,
  isNearToken,
  isRecommendedFile,
  liveFavorites,
  localeTags,
  normalize,
  normalizeOsHint,
  otherTabMatches,
  pickDetailOs,
  queryMatchesLiterally,
  recommendedFirst,
  searchRanksByScore,
  searchScore,
  shortFileName,
  showFileSearch,
  slugify,
  tabFadeEdges,
} from "../src/utils/catalog.ts";

const hiddify = apps.find((app) => app.name === "Hiddify");
assert.ok(hiddify, "Hiddify must exist in the catalog");

test("normalize folds Persian digits, Arabic letters and ZWNJ", () => {
  assert.equal(normalize("۷۲"), "72");
  assert.equal(normalize("٧٢"), "72");
  assert.equal(normalize("نشان\u200cشده"), "نشانشده");
  assert.equal(normalize("  Hello   World  "), "hello world");
});

test("typo tolerance finds near names and keeps short words exact", () => {
  assert.equal(editDistance("v2ryang", "v2rayng"), 1);
  assert.equal(isNearToken("hidify", "hiddify hiddify manager"), true);
  assert.equal(isNearToken("v2ryang", "v2rayng android"), true);
  assert.equal(isNearToken("pc", "windows pc computer"), true);
  assert.equal(isNearToken("xyz", "windows pc computer"), false);
});

test("typo tolerance also works for Persian words", () => {
  assert.ok(hiddify);
  const haystack = normalize(`${hiddify.name} ${hiddify.fa} ${hiddify.desc}`);
  // One wrong or missing letter in a Persian query used to return no result: the haystack was
  // split on ASCII only, so every Persian word was dropped before editDistance ran.
  assert.equal(isNearToken("هدیفای", haystack), true);
  assert.equal(isNearToken("هیدیفی", haystack), true);
  assert.equal(isNearToken("ناشناخته", haystack), false);
});

test("a literal query hit is told apart from a typo-tolerant hit", () => {
  const text = "Hiddify هیدیفای کلاینت";
  assert.equal(queryMatchesLiterally(text, "hiddify"), true);
  assert.equal(queryMatchesLiterally(text, "هیدیفای"), true);
  assert.equal(queryMatchesLiterally(text, "هدیفای"), false);
  assert.equal(queryMatchesLiterally(text, "   "), false);
});

test("a favorite that left the catalog is dropped from the order, counts and storage", () => {
  const catalog = [{ name: "Hiddify" }, { name: "v2rayNG" }, { name: "Outline" }];
  // NekoBox was removed from the directory but can stay in an older saved list. The raw list
  // made the detail page say "Starred 2 of 3" and let the last real favorite swap with the ghost.
  assert.deepEqual(liveFavorites(["NekoBox", "Hiddify", "v2rayNG"], catalog), ["Hiddify", "v2rayNG"]);
  // Order is kept, and a duplicated or unknown name never takes a second slot.
  assert.deepEqual(liveFavorites(["Outline", "Hiddify", "Outline", "Ghost"], catalog), ["Outline", "Hiddify"]);
  assert.deepEqual(liveFavorites([], catalog), []);
});

test("searchScore ranks a name match above a description match", () => {
  assert.ok(hiddify);
  const byName = searchScore(hiddify, "hiddify");
  const byDesc = searchScore(hiddify, "proxy");
  assert.ok(byName > byDesc, `name ${byName} should beat description ${byDesc}`);
  assert.equal(searchScore(hiddify, "hiddify"), 120);
});

test("an explicit sort order wins over search ranking", () => {
  assert.equal(searchRanksByScore("default"), true);
  for (const sort of ["name", "platforms", "direct", "starred", "recent"] as const) {
    assert.equal(searchRanksByScore(sort), false, `${sort} must keep its order during a search`);
  }
});

test("English panel counter uses the singular for one option", () => {
  assert.equal(dict.en.paths(1), "1 option");
  assert.equal(dict.en.paths(2), "2 options");
  assert.equal(dict.en.paths(5), "5 options");
  assert.equal(dict.en.items(1), "1 item");
});

test("Persian panel counter keeps Persian digits and the same label for every count", () => {
  assert.equal(dict.fa.paths(1), "۱ مسیر موجود");
  assert.equal(dict.fa.paths(5), "۵ مسیر موجود");
});

test("appHref carries the catalog OS filter only when one is active", () => {
  const h = { name: "Hiddify" };
  assert.equal(appHref(h), "#/apps/hiddify");
  assert.equal(appHref(h, "all"), "#/apps/hiddify");
  assert.equal(appHref(h, "ios"), "#/apps/hiddify?os=ios");
  assert.equal(appHref({ name: "1-1-1-1 Warp" }), "#/apps/1-1-1-1-warp");
  assert.equal(slugify("v2rayNG"), "v2rayng");
});

test("an OS filter on the card opens the matching tab on the app page", () => {
  const rendered = ["android", "ios", "windows", "macos", "linux"] as const;
  const raw = ["android", "ios", "windows", "macos", "linux"];
  // The visitor is on Windows, but the catalog was filtered by iOS: the iOS tab must win.
  assert.equal(pickDetailOs([...rendered], "ios", "windows", raw as never), "ios");
  // No valid hint: the visitor's own OS is used.
  assert.equal(pickDetailOs([...rendered], "", "windows", raw as never), "windows");
  assert.equal(pickDetailOs([...rendered], "router", "windows", raw as never), "windows");
});

test("an invalid ?os= falls back to a rendered tab, never an empty panel", () => {
  // Merged app: data has openwrt + router, but only the OpenWrt tab is rendered.
  assert.equal(pickDetailOs(["openwrt"], "router", "windows", ["openwrt", "router"]), "openwrt");
  // Linux visitor on an OpenWrt app: the OpenWrt tab is the best match.
  assert.equal(pickDetailOs(["openwrt"], "", "linux", ["openwrt", "router"]), "openwrt");
  // Router-only app with an iOS hint.
  assert.equal(pickDetailOs(["router"], "ios", "windows", ["router"]), "router");
  // Even if the raw data puts router first, the result is always a rendered tab.
  assert.equal(pickDetailOs(["openwrt"], "", "windows", ["router", "openwrt"]), "openwrt");
});

test("shortFileName drops the app name and version but keeps short or plain names", () => {
  assert.equal(shortFileName("Clash.Verge_1.2.3_x64-setup.exe"), "x64-setup.exe");
  assert.equal(shortFileName("Hiddify-MacOS-Installer.pkg"), "Hiddify-MacOS-Installer.pkg");
  assert.equal(shortFileName("app_1.0_a.apk"), "app_1.0_a.apk");
});

test("shortFileName keeps underscores that belong to an architecture or a non-version suffix", () => {
  // The underscore inside x86_64 is not a Name_version separator; cutting at it showed "64.apk".
  assert.equal(shortFileName("NekoBox-1.4.2-x86_64.apk"), "NekoBox-1.4.2-x86_64.apk");
  assert.equal(shortFileName("Hiddify-Android-x86_64.apk"), "Hiddify-Android-x86_64.apk");
  assert.equal(shortFileName("Clash.Verge-2.6.0-1.x86_64.rpm"), "Clash.Verge-2.6.0-1.x86_64.rpm");
  assert.equal(shortFileName("Happ_beta.apk"), "Happ_beta.apk");
  // A real version prefix is still removed.
  assert.equal(shortFileName("sing-box_1.14.9_linux_x86_64.pkg.tar.zst"), "linux_x86_64.pkg.tar.zst");
  assert.equal(shortFileName("v2rayNG_2.3.15_x86_64.apk"), "x86_64.apk");
  // "_64_" after x86 is the architecture, not a version segment.
  assert.equal(shortFileName("dae-linux-x86_64_v2_sse.deb"), "dae-linux-x86_64_v2_sse.deb");
});

test("no release asset loses x86_64 in its shown short name", () => {
  const releases = JSON.parse(fs.readFileSync(new URL("../src/release-manifest.json", import.meta.url), "utf8")) as Record<
    string,
    { assets: { name: string }[] }[]
  >;
  let checked = 0;
  for (const list of Object.values(releases)) {
    for (const release of list) {
      for (const asset of release.assets) {
        if (!asset.name.includes("x86_64")) continue;
        checked++;
        assert.match(shortFileName(asset.name), /x86_64/, `${asset.name} lost its architecture`);
      }
    }
  }
  assert.ok(checked > 0, "expected at least one x86_64 asset in the manifest");
});

test("file search matches the release version shown on the row", () => {
  const releases = JSON.parse(fs.readFileSync(new URL("../src/release-manifest.json", import.meta.url), "utf8")) as Record<
    string,
    { tag: string; assets: { name: string }[] }[]
  >;
  const release = releases["Happ Proxy"].find((item) => item.tag === "4.8.17");
  assert.ok(release, "Happ Proxy 4.8.17 must exist in the manifest");
  const deb = release.assets.find((asset) => asset.name === "Happ.linux.x64.deb");
  assert.ok(deb, "Happ Linux deb must exist");
  // The version column shows 4.8.17; searching that version must keep the row.
  assert.equal(fileMatchesQuery(deb.name, release.tag, "", "4.8.17", dict.fa), true);
  assert.equal(fileMatchesQuery(deb.name, release.tag, "", "۴.۸.۱۷", dict.en), true);
  assert.equal(fileMatchesQuery(deb.name, release.tag, "", "4.9.0", dict.en), false);
  // Name, format and label still match, and an empty query keeps every row.
  assert.equal(fileMatchesQuery(deb.name, release.tag, "", "x64.deb", dict.en), true);
  assert.equal(fileMatchesQuery(deb.name, release.tag, "", "deb", dict.en), true);
  assert.equal(fileMatchesQuery(deb.name, release.tag, "Linux amd64 package", "amd64 package", dict.en), true);
  assert.equal(fileMatchesQuery(deb.name, release.tag, "", "   ", dict.en), true);
});

test("fileFormat labels .app.tar.gz before .tar.gz and decimal IPK names last", () => {
  assert.equal(fileFormat("Hiddify.app.tar.gz"), "APP");
  assert.equal(fileFormat("Hiddify.tar.gz"), "TGZ");
  assert.equal(fileFormat("luci-app-openclash-0.48.002.apk"), "APK");
  assert.equal(fileFormat("file.dmg.asc"), "SIG");
});

test("isChecksumFile recognizes checksum and signature files", () => {
  for (const name of ["SHA256SUMS", "SHA256SUMS.txt", "app.apk.sha256", "app.dmg.asc", "app.exe.sig", "MD5SUMS"]) {
    assert.equal(isChecksumFile(name), true, name);
  }
  for (const name of ["app.apk", "app-setup.exe", "app.dmg"]) {
    assert.equal(isChecksumFile(name), false, name);
  }
});

test("isRecommendedFile follows the release architecture and the macOS installer fallback", () => {
  assert.equal(isRecommendedFile("app-universal.apk", "android", [{ name: "app-universal.apk" }]), true);
  assert.equal(isRecommendedFile("app-arm64.apk", "android", [{ name: "app-arm64.apk" }]), true);
  assert.equal(isRecommendedFile("app-x64.exe", "windows", [{ name: "app-x64.exe" }]), true);
  assert.equal(isRecommendedFile("app-1.0-beta-x64.exe", "windows", [{ name: "app-1.0-beta-x64.exe" }]), false);
  // Windows: an ARM64 installer next to the x64 build must not be tagged as recommended.
  const winBoth = [{ name: "Clash.Verge_2.6.0_x64-setup.exe" }, { name: "Clash.Verge_2.6.0_arm64-setup.exe" }];
  assert.equal(isRecommendedFile("Clash.Verge_2.6.0_x64-setup.exe", "windows", winBoth), true);
  assert.equal(isRecommendedFile("Clash.Verge_2.6.0_arm64-setup.exe", "windows", winBoth), false);
  assert.equal(isRecommendedFile("app-arm64.msix", "windows", [{ name: "app-amd64.msi" }, { name: "app-arm64.msix" }]), false);
  // A release with only an ARM64 installer still recommends it (the only Windows download).
  assert.equal(isRecommendedFile("app-arm64-setup.exe", "windows", [{ name: "app-arm64-setup.exe" }]), true);
  // A 32-bit-only Windows release gets no recommended row, same as before.
  assert.equal(isRecommendedFile("app-x86.exe", "windows", [{ name: "app-x86.exe" }]), false);
  assert.equal(isRecommendedFile("Hiddify-MacOS-Installer.pkg", "macos", [{ name: "Hiddify-MacOS-Installer.pkg" }]), true);
  assert.equal(
    isRecommendedFile("app-x64.dmg", "macos", [{ name: "app-x64.dmg" }, { name: "app-arm64.dmg" }]),
    false,
  );
  assert.equal(
    isRecommendedFile("app-arm64.dmg", "macos", [{ name: "app-x64.dmg" }, { name: "app-arm64.dmg" }]),
    true,
  );
});

test("an Android release with only a plain APK still gets one recommended row", () => {
  // Happ and Lantern ship a generic APK with no architecture in the name. The old rule only
  // accepted universal/arm64, so the Android tab of these apps had no recommended row at all.
  const happ = [{ name: "Happ.apk" }, { name: "Happ_beta.apk" }];
  assert.equal(isRecommendedFile("Happ.apk", "android", happ), true);
  assert.equal(isRecommendedFile("Happ_beta.apk", "android", happ), false);
  const lantern = [{ name: "lantern-installer-armv7.apk" }, { name: "lantern-installer.apk" }];
  assert.equal(isRecommendedFile("lantern-installer.apk", "android", lantern), true);
  assert.equal(isRecommendedFile("lantern-installer-armv7.apk", "android", lantern), false);
  // A plain APK must not win when the release has an arm64 build: only the arm64 row is recommended.
  const mixed = [{ name: "app.apk" }, { name: "app-arm64.apk" }];
  assert.equal(isRecommendedFile("app.apk", "android", mixed), false);
  assert.equal(isRecommendedFile("app-arm64.apk", "android", mixed), true);
  // Two universal APKs in one release must not produce two badges.
  const bettbox = [
    { name: "Bettbox-1.20.4-android-standard-universal.apk" },
    { name: "Bettbox-1.20.4-android-universal.apk" },
  ];
  assert.equal(isRecommendedFile("Bettbox-1.20.4-android-standard-universal.apk", "android", bettbox), true);
  assert.equal(isRecommendedFile("Bettbox-1.20.4-android-universal.apk", "android", bettbox), false);
  // A nightly-only release stays without a recommendation.
  assert.equal(isRecommendedFile("shadowsocks-5.3.5-nightly.apk", "android", [{ name: "shadowsocks-5.3.5-nightly.apk" }]), false);
});

test("Windows and macOS recommend the plain build when a release lists several", () => {
  // Clash Party shipped four x64 installers and Nyanpasu three: only the plain setup is recommended.
  const party = [
    { name: "clash-party-win7-2.0.5-x64-setup.exe" },
    { name: "clash-party-windows-2.0.5-x64-setup.exe" },
    { name: "mihomo-party-win7-2.0.5-x64-setup.exe" },
    { name: "mihomo-party-windows-2.0.5-x64-setup.exe" },
  ];
  assert.equal(isRecommendedFile("clash-party-windows-2.0.5-x64-setup.exe", "windows", party), true);
  for (const file of party.filter((f) => f.name !== "clash-party-windows-2.0.5-x64-setup.exe")) {
    assert.equal(isRecommendedFile(file.name, "windows", party), false, file.name);
  }
  const nyanpasu = [
    { name: "Clash.Nyanpasu_2.0.1_fixed-webview-x64-setup.exe" },
    { name: "Clash.Nyanpasu_2.0.1_x64-setup.exe" },
    { name: "Clash.Nyanpasu_2.0.1_x64-updater.exe" },
  ];
  assert.equal(isRecommendedFile("Clash.Nyanpasu_2.0.1_x64-setup.exe", "windows", nyanpasu), true);
  // An EXE beats an MSIX of the same build (Hiddify) and a plain build beats an AVX one (Hysteria).
  const hiddifyWin = [{ name: "Hiddify-Windows-Setup-x64.exe" }, { name: "Hiddify-Windows-Setup-x64.Msix" }];
  assert.equal(isRecommendedFile("Hiddify-Windows-Setup-x64.exe", "windows", hiddifyWin), true);
  assert.equal(isRecommendedFile("Hiddify-Windows-Setup-x64.Msix", "windows", hiddifyWin), false);
  const hysteria = [{ name: "hysteria-windows-amd64-avx.exe" }, { name: "hysteria-windows-amd64.exe" }];
  assert.equal(isRecommendedFile("hysteria-windows-amd64.exe", "windows", hysteria), true);
  assert.equal(isRecommendedFile("hysteria-windows-amd64-avx.exe", "windows", hysteria), false);
  // macOS: a DMG beats its PKG twin (Karing), a PKG beats a tar.gz (sing-box), and a plain build
  // beats a legacy or standard variant.
  const karing = [{ name: "karing_1.2.28.3100_macos_universal.pkg" }, { name: "karing_1.2.28.3100_macos_universal.dmg" }];
  assert.equal(isRecommendedFile("karing_1.2.28.3100_macos_universal.dmg", "macos", karing), true);
  assert.equal(isRecommendedFile("karing_1.2.28.3100_macos_universal.pkg", "macos", karing), false);
  const singbox = [{ name: "SFM-1.14.9-Universal.pkg" }, { name: "sing-box-1.14.9-darwin-arm64.tar.gz" }];
  assert.equal(isRecommendedFile("SFM-1.14.9-Universal.pkg", "macos", singbox), true);
  assert.equal(isRecommendedFile("sing-box-1.14.9-darwin-arm64.tar.gz", "macos", singbox), false);
  const bettbox = [{ name: "Bettbox-1.20.4-macos-arm64-standard.dmg" }, { name: "Bettbox-1.20.4-macos-arm64.dmg" }];
  assert.equal(isRecommendedFile("Bettbox-1.20.4-macos-arm64.dmg", "macos", bettbox), true);
  assert.equal(isRecommendedFile("Bettbox-1.20.4-macos-arm64-standard.dmg", "macos", bettbox), false);
});

test("Windows and macOS recommend a portable build when a release has no installer", () => {
  // ZIP-only releases (v2rayN, Xray-core, Mihomo, Nekoray, GUI.for.SingBox, Shadowsocks) and
  // architecture-neutral installers (lantern-installer.exe, Throne universal installer) used to
  // leave the whole Windows tab with no recommended row.
  assert.equal(isRecommendedFile("v2rayN-windows-64-desktop.zip", "windows", v2rayN), true);
  for (const file of v2rayN.filter((f) => f.name !== "v2rayN-windows-64-desktop.zip")) {
    assert.equal(isRecommendedFile(file.name, "windows", v2rayN), false, file.name);
  }
  // The x64 archive beats the ARM64 installer, so an x64 user is never sent to an ARM build.
  assert.equal(isRecommendedFile("sing-box-1.14.9-windows-amd64.zip", "windows", armNextToZip), true);
  assert.equal(isRecommendedFile("sfw-1.14.9-arm64.exe", "windows", armNextToZip), false);
  // A helper variant (win7, Go version) loses to the plain x64 archive.
  assert.equal(isRecommendedFile("Xray-windows-64.zip", "windows", xray), true);
  assert.equal(isRecommendedFile("Xray-win7-64.zip", "windows", xray), false);
  assert.equal(isRecommendedFile("Xray-windows-32.zip", "windows", xray), false);
  assert.equal(isRecommendedFile("mihomo-windows-amd64-v1-v1.19.35.zip", "windows", mihomo), true);
  assert.equal(isRecommendedFile("mihomo-windows-amd64-v1-go120-v1.19.35.zip", "windows", mihomo), false);
  // An installer without an architecture token is still the right file when nothing better exists.
  const throne = [
    { name: "Throne-1.4.6-windows-universal-installer.exe" },
    { name: "Throne-1.4.6-windows64.zip" },
    { name: "Throne-1.4.6-windows-arm64.zip" },
  ];
  assert.equal(isRecommendedFile("Throne-1.4.6-windows-universal-installer.exe", "windows", throne), true);
  assert.equal(isRecommendedFile("Throne-1.4.6-windows64.zip", "windows", throne), false);
  // macOS without an architecture token: a DMG-only release (Lantern) is recommended too.
  const lantern = [{ name: "lantern-installer.dmg" }];
  assert.equal(isRecommendedFile("lantern-installer.dmg", "macos", lantern), true);
  // macOS with an explicit architecture still recommends the ARM64 build of a ZIP-only release.
  const throneMac = [{ name: "Throne-1.4.6-macos-amd64.zip" }, { name: "Throne-1.4.6-macos-arm64.zip" }];
  assert.equal(isRecommendedFile("Throne-1.4.6-macos-arm64.zip", "macos", throneMac), true);
  assert.equal(isRecommendedFile("Throne-1.4.6-macos-amd64.zip", "macos", throneMac), false);
});

test("recommendedFirst puts the recommended file on top and keeps the other rows in order", () => {
  const files = [
    { name: "app-windows-86.zip" },
    { name: "app-windows-64.zip" },
    { name: "app-windows-arm64.zip" },
  ];
  assert.deepEqual(
    recommendedFirst(files, "windows").map((file) => file.name),
    ["app-windows-64.zip", "app-windows-86.zip", "app-windows-arm64.zip"],
  );
  // A row that is already first keeps its place without a copy, and an OS without any
  // recommendation (iOS here) gets the same list back untouched.
  assert.equal(recommendedFirst(files, "windows").includes(files[1]), true);
  const ios = [{ name: "a.ipa" }, { name: "b.ipa" }];
  assert.equal(recommendedFirst(ios, "ios"), ios);
});

test("Linux and OpenWrt releases recommend one plain package for x64 and the newest branch", () => {
  // Desktop Linux: a .deb beats RPM, AppImage and archives; x64 beats arm64; helper, CLI and
  // microarchitecture builds lose. Before this, every Linux tab had no recommended row.
  assert.equal(isRecommendedFile("Hiddify-Debian-x64.deb", "linux", hiddifyLinux), true);
  assert.equal(isRecommendedFile("Hiddify-Linux-x64.AppImage", "linux", hiddifyLinux), false);
  assert.equal(isRecommendedFile("Hiddify-rpm-x64.rpm", "linux", hiddifyLinux), false);
  assert.equal(isRecommendedFile("Hiddify-Linux-x64.AppImage.tar.gz", "linux", hiddifyLinux), false);
  assert.equal(isRecommendedFile("v2rayN-linux-64.deb", "linux", v2rayNLinux), true);
  for (const name of ["v2rayN-linux-arm64.deb", "v2rayN-linux-loong64.deb", "v2rayN-linux-rhel-64.rpm", "v2rayN-linux-64.zip"]) {
    assert.equal(isRecommendedFile(name, "linux", v2rayNLinux), false, name);
  }
  assert.equal(isRecommendedFile("FlClash-0.9.7-linux-amd64.deb", "linux", flclashLinux), true);
  assert.equal(isRecommendedFile("FlClash-0.9.7-linux-amd64.AppImage", "linux", flclashLinux), false);
  assert.equal(isRecommendedFile("FlClash-0.9.7-linux-arm64.deb", "linux", flclashLinux), false);
  // x86-64-v2 and SSE builds need a newer CPU than the plain deb.
  assert.equal(isRecommendedFile("dae-linux-x86_64.deb", "linux", daeLinux), true);
  assert.equal(isRecommendedFile("dae-linux-x86_64_v2_sse.deb", "linux", daeLinux), false);
  // A glibc archive beats the musl and Android cross-builds when the release has no package.
  assert.equal(isRecommendedFile("shadowsocks-v1.25.0.x86_64-unknown-linux-gnu.tar.xz", "linux", shadowsocksLinux), true);
  assert.equal(isRecommendedFile("shadowsocks-v1.25.0.x86_64-unknown-linux-musl.tar.xz", "linux", shadowsocksLinux), false);
  assert.equal(isRecommendedFile("shadowsocks-v1.25.0.x86_64-linux-android.tar.xz", "linux", shadowsocksLinux), false);
  // A package with no architecture token (Lantern) is the fallback when no x64 build exists.
  assert.equal(isRecommendedFile("lantern-installer.deb", "linux", lanternLinux), true);
  assert.equal(isRecommendedFile("lantern-installer-arm64.deb", "linux", lanternLinux), false);
  // OpenWrt: the arch-neutral _all IPK wins, a translation package never does, and the newest
  // named OpenWrt branch beats an older one.
  assert.equal(isRecommendedFile("23.05-24.10_luci-app-passwall_26.12.26-r1_all.ipk", "openwrt", passwall), true);
  assert.equal(isRecommendedFile("22.03-_luci-app-passwall_26.12.26_all.ipk", "openwrt", passwall), false);
  assert.equal(isRecommendedFile("25.12+_luci-i18n-passwall-zh-cn-26.12.26.apk", "openwrt", passwall), false);
  assert.equal(isRecommendedFile("luci-app-openclash_0.48.002_all.ipk", "openwrt", openclash), true);
  assert.equal(isRecommendedFile("luci-app-openclash-0.48.002.apk", "openwrt", openclash), false);
  assert.equal(isRecommendedFile("sing-box_1.14.11_openwrt_x86_64.ipk", "openwrt", singboxOpenwrt), true);
  assert.equal(isRecommendedFile("sing-box_1.14.11_openwrt_aarch64_generic.ipk", "openwrt", singboxOpenwrt), false);
  assert.equal(isRecommendedFile("open-box-v0.1.526-openwrt-x64.ipk", "openwrt", openbox), true);
  assert.equal(isRecommendedFile("open-box-v0.1.526-openwrt-arm64.ipk", "openwrt", openbox), false);
});

test("an empty file filter points to the other tab that has the match", () => {
  const groups = [
    { os: "windows" as const, files: [{ name: "Hiddify-Windows-Setup-x64.exe", tag: "4.0.0" }] },
    { os: "linux" as const, files: [{ name: "Hiddify-Debian-x64.deb", tag: "4.0.0" }, { name: "Hiddify-rpm-x64.rpm", tag: "4.0.0" }] },
    { os: "macos" as const, files: [{ name: "Hiddify-MacOS-Installer.pkg", tag: "4.0.0" }] },
  ];
  // Typing "deb" on the Windows tab finds no row there, but the Linux tab has one.
  assert.deepEqual(otherTabMatches(groups, "windows", "deb", dict.en), [{ os: "linux", count: 1 }]);
  // The current tab is never suggested, and a term that matches nowhere returns no chips.
  assert.deepEqual(otherTabMatches(groups, "linux", "deb", dict.en), []);
  assert.deepEqual(otherTabMatches(groups, "windows", "zzz", dict.en), []);
  assert.deepEqual(otherTabMatches(groups, "windows", "   ", dict.en), []);
  // A version shared by other tabs is found too.
  assert.deepEqual(otherTabMatches(groups, "windows", "4.0.0", dict.en), [
    { os: "linux", count: 2 },
    { os: "macos", count: 1 },
  ]);
});

test("a direct download row in another tab is offered by the empty file filter", () => {
  const groups = [
    { os: "windows" as const, files: [{ name: "Shadowsocks-4.4.1.0.zip", tag: "4.4.1" }] },
    {
      os: "linux" as const,
      files: [{ name: "https://example.com/outline-client_amd64.deb", label: "Linux amd64 package" }],
    },
  ];
  // A direct link is a row of its tab, so the term and its link label both count.
  assert.deepEqual(otherTabMatches(groups, "windows", "deb", dict.en), [{ os: "linux", count: 1 }]);
  assert.deepEqual(otherTabMatches(groups, "windows", "package", dict.en), [{ os: "linux", count: 1 }]);
});

test("a carried file filter keeps the search box visible in a short two-row tab", () => {
  // Tabs with more than two rows always show the search box.
  assert.equal(showFileSearch(3, 0, ""), true);
  assert.equal(showFileSearch(0, 3, ""), true);
  // Two release files plus one direct link are three rows (Orbot on Android), so the box shows.
  assert.equal(showFileSearch(2, 1, ""), true);
  // A short tab hides it while there is no query; before this, the query jump chip carried
  // "exe" into the two-row Windows tab of Clash Mi and filtered it with no visible box.
  assert.equal(showFileSearch(2, 0, ""), false);
  assert.equal(showFileSearch(1, 1, ""), false);
  assert.equal(showFileSearch(0, 0, "   "), false);
  assert.equal(showFileSearch(2, 0, "exe"), true);
  assert.equal(showFileSearch(1, 0, "dmg"), true);
});

test("every stable Windows, macOS, Linux and OpenWrt release of the manifest offers a recommended file", () => {
  const releases = JSON.parse(fs.readFileSync(new URL("../src/release-manifest.json", import.meta.url), "utf8")) as Record<
    string,
    { tag: string; assets: { platform: string; name: string }[] }[]
  >;
  const preview = /(?:beta|alpha|nightly|unsigned|(?:^|[-_. ])rc(?:[-_.0-9]|$))/;
  let checked = 0;
  for (const [name, list] of Object.entries(releases)) {
    for (const release of list) {
      for (const os of ["windows", "macos", "linux", "openwrt"] as const) {
        const files = release.assets.filter((file) => file.platform === os);
        if (!files.length || files.every((file) => preview.test(file.name.toLowerCase()))) continue;
        checked++;
        const recommended = files.filter((file) => isRecommendedFile(file.name, os, files));
        assert.equal(recommended.length, 1, `${name} ${release.tag} ${os}: ${recommended.map((f) => f.name).join(", ")}`);
      }
    }
  }
  assert.ok(checked > 0, "the manifest must have stable Windows and macOS releases");
});

const v2rayN = [
  { name: "v2rayN-windows-arm64-desktop.zip" },
  { name: "v2rayN-windows-arm64.zip" },
  { name: "v2rayN-windows-64-desktop.zip" },
  { name: "v2rayN-windows-64.zip" },
  { name: "v2rayN-windows-86-desktop.zip" },
  { name: "v2rayN-windows-86.zip" },
];
const armNextToZip = [{ name: "sfw-1.14.9-arm64.exe" }, { name: "sing-box-1.14.9-windows-amd64.zip" }, { name: "sing-box-1.14.9-windows-arm64.zip" }];
const xray = [
  { name: "Xray-win7-32.zip" },
  { name: "Xray-win7-64.zip" },
  { name: "Xray-windows-32.zip" },
  { name: "Xray-windows-64.zip" },
];
const mihomo = [
  { name: "mihomo-windows-amd64-v1-go120-v1.19.35.zip" },
  { name: "mihomo-windows-amd64-v1-v1.19.35.zip" },
];
const hiddifyLinux = [
  { name: "Hiddify-Debian-x64.deb" },
  { name: "Hiddify-Linux-x64.AppImage" },
  { name: "Hiddify-Linux-x64.AppImage.tar.gz" },
  { name: "Hiddify-rpm-x64.rpm" },
  { name: "Hiddify-Debian-arm64.deb" },
  { name: "Hiddify-Linux-arm64.AppImage" },
];
const v2rayNLinux = [
  { name: "v2rayN-linux-arm64.deb" },
  { name: "v2rayN-linux-arm64.zip" },
  { name: "v2rayN-linux-rhel-arm64.rpm" },
  { name: "v2rayN-linux-64.deb" },
  { name: "v2rayN-linux-64.zip" },
  { name: "v2rayN-linux-loong64.deb" },
  { name: "v2rayN-linux-rhel-64.rpm" },
  { name: "v2rayN-linux-rhel-loong64.rpm" },
  { name: "v2rayN-linux-rhel-riscv64.rpm" },
];
const flclashLinux = [
  { name: "FlClash-0.9.7-linux-amd64.AppImage" },
  { name: "FlClash-0.9.7-linux-amd64.deb" },
  { name: "FlClash-0.9.7-linux-amd64.rpm" },
  { name: "FlClash-0.9.7-linux-arm64.AppImage" },
  { name: "FlClash-0.9.7-linux-arm64.deb" },
];
const daeLinux = [
  { name: "dae-linux-x86_64.deb" },
  { name: "dae-linux-x86_64.pkg.tar.zst" },
  { name: "dae-linux-x86_64.rpm" },
  { name: "dae-linux-x86_64.tar.xz" },
  { name: "dae-linux-x86_64_v2_sse.deb" },
  { name: "dae-linux-x86_64_v2_sse.pkg.tar.zst" },
];
const shadowsocksLinux = [
  { name: "shadowsocks-v1.25.0.x86_64-linux-android.tar.xz" },
  { name: "shadowsocks-v1.25.0.x86_64-unknown-linux-gnu.tar.xz" },
  { name: "shadowsocks-v1.25.0.x86_64-unknown-linux-musl.tar.xz" },
  { name: "shadowsocks-v1.25.0.aarch64-unknown-linux-gnu.tar.xz" },
];
const lanternLinux = [
  { name: "lantern-installer-arm64.deb" },
  { name: "lantern-installer-arm64.pkg.tar.zst" },
  { name: "lantern-installer-arm64.rpm" },
  { name: "lantern-installer.deb" },
  { name: "lantern-installer.pkg.tar.zst" },
  { name: "lantern-installer.rpm" },
];
const passwall = [
  { name: "22.03-_luci-app-passwall_26.12.26_all.ipk" },
  { name: "22.03-_luci-i18n-passwall-zh-cn_26.12.26_all.ipk" },
  { name: "23.05-24.10_luci-app-passwall_26.12.26-r1_all.ipk" },
  { name: "23.05-24.10_luci-i18n-passwall-zh-cn_26.12.26_all.ipk" },
  { name: "25.12+_luci-app-passwall-26.12.26-r1.apk" },
  { name: "25.12+_luci-i18n-passwall-zh-cn-26.12.26.apk" },
];
const openclash = [{ name: "luci-app-openclash-0.48.002.apk" }, { name: "luci-app-openclash_0.48.002_all.ipk" }];
const singboxOpenwrt = [
  { name: "sing-box_1.14.11_openwrt_x86_64.apk" },
  { name: "sing-box_1.14.11_openwrt_x86_64.ipk" },
  { name: "sing-box_1.14.11_openwrt_aarch64_cortex-a53.ipk" },
  { name: "sing-box_1.14.11_openwrt_aarch64_generic.ipk" },
];
const openbox = [
  { name: "open-box-v0.1.526-openwrt-x64.apk" },
  { name: "open-box-v0.1.526-openwrt-x64.ipk" },
  { name: "open-box-v0.1.526-openwrt-arm64.apk" },
  { name: "open-box-v0.1.526-openwrt-arm64.ipk" },
];

test("no release in the manifest recommends more than one file per OS", () => {
  const releases = JSON.parse(fs.readFileSync(new URL("../src/release-manifest.json", import.meta.url), "utf8")) as Record<
    string,
    { tag: string; assets: { platform: string; name: string }[] }[]
  >;
  let checked = 0;
  for (const [name, list] of Object.entries(releases)) {
    for (const release of list) {
      for (const os of ["android", "windows", "macos", "linux", "openwrt"] as const) {
        const files = release.assets.filter((file) => file.platform === os);
        const recommended = files.filter((file) => isRecommendedFile(file.name, os, files));
        assert.ok(recommended.length <= 1, `${name} ${release.tag} ${os}: ${recommended.map((f) => f.name).join(", ")}`);
        checked += files.length;
      }
    }
  }
  assert.ok(checked > 0, "the manifest must have release assets to check");
});

test("every stable Android release of the manifest offers a recommended file", () => {
  const releases = JSON.parse(fs.readFileSync(new URL("../src/release-manifest.json", import.meta.url), "utf8")) as Record<
    string,
    { tag: string; assets: { platform: string; name: string }[] }[]
  >;
  const preview = /(?:beta|alpha|nightly|unsigned|(?:^|[-_. ])rc(?:[-_.0-9]|$))/;
  let checked = 0;
  for (const [name, list] of Object.entries(releases)) {
    for (const release of list) {
      const files = release.assets.filter((file) => file.platform === "android");
      if (!files.length || files.every((file) => preview.test(file.name.toLowerCase()))) continue;
      checked++;
      const recommended = files.filter((file) => isRecommendedFile(file.name, "android", files));
      assert.equal(recommended.length, 1, `${name} ${release.tag}: ${recommended.map((f) => f.name).join(", ")}`);
    }
  }
  assert.ok(checked > 0, "the manifest must have a stable Android release");
});

test("no Windows release recommends an ARM64 installer when an x64 build exists", () => {
  const releases = JSON.parse(fs.readFileSync(new URL("../src/release-manifest.json", import.meta.url), "utf8")) as Record<
    string,
    { tag: string; assets: { platform: string; name: string }[] }[]
  >;
  let checked = 0;
  for (const [name, list] of Object.entries(releases)) {
    for (const release of list) {
      const files = release.assets.filter((file) => file.platform === "windows");
      const hasX64 = files.some((file) => /x64|amd64|win64/i.test(file.name) && !/arm64|aarch64/i.test(file.name));
      if (!hasX64) continue;
      for (const file of files.filter((f) => /arm64|aarch64/i.test(f.name))) {
        assert.equal(isRecommendedFile(file.name, "windows", files), false, `${name} ${release.tag} ${file.name}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 0, "expected at least one Windows ARM64 asset next to an x64 build");
});

test("fileDescription uses the dictionary for the format, architecture and channel", () => {
  assert.equal(fileDescription("Hiddify-MacOS-Installer.pkg", "v1.0", dict.en), "PKG · Download");
  assert.match(fileDescription("app-x64.exe", "v1.0", dict.en), /^EXE · 64-bit \/ x64/);
  assert.match(fileDescription("app-x64.exe", "v1.0", dict.fa), /^EXE · ۶۴ بیتی \(x64\)/);
  assert.match(fileDescription("app-1.0-beta-x64.exe", "v1.0-beta", dict.en), /Preview/);
  assert.match(fileDescription("app-portable-x64.exe", "v1.0", dict.en), /Portable/);
});

test("the catalog data stays consistent", () => {
  const names = new Set<string>();
  const slugs = new Set<string>();
  const icons = JSON.parse(fs.readFileSync(new URL("../src/icon-manifest.json", import.meta.url), "utf8")) as Record<string, string>;
  const releases = JSON.parse(fs.readFileSync(new URL("../src/release-manifest.json", import.meta.url), "utf8")) as Record<
    string,
    { assets: { platform: string; name: string }[] }[]
  >;
  for (const app of apps) {
    assert.equal(names.has(app.name), false, `duplicate app name: ${app.name}`);
    names.add(app.name);
    const slug = slugify(app.name);
    assert.equal(slugs.has(slug), false, `duplicate slug: ${slug}`);
    slugs.add(slug);
    assert.ok(icons[app.name], `icon manifest has no entry for ${app.name}`);
    assert.ok(
      fs.existsSync(new URL(`../public/app-icons/${icons[app.name]}`, import.meta.url)),
      `icon file is missing for ${app.name}`,
    );
    assert.ok(app.os.length > 0, `${app.name} has no platform`);
    for (const release of releases[app.name] || []) {
      for (const asset of release.assets) {
        assert.ok(app.os.includes(asset.platform as never), `${app.name}: asset ${asset.name} is on ${asset.platform}, not in app.os`);
      }
    }
  }
});

test("canonical/share URL and Open Graph locale follow the app page and language", () => {
  assert.equal(SITE_BASE, "https://matrixteam.cv/vpn-directory/");
  assert.equal(appShareUrl("Hiddify"), "https://matrixteam.cv/vpn-directory/#/apps/hiddify");
  assert.equal(appShareUrl("1-1-1-1 Warp"), "https://matrixteam.cv/vpn-directory/#/apps/1-1-1-1-warp");
  assert.deepEqual(localeTags("fa"), { locale: "fa_IR", alternate: "en_US" });
  assert.deepEqual(localeTags("en"), { locale: "en_US", alternate: "fa_IR" });
});

test("star toasts name the app in both languages", () => {
  assert.equal(dict.en.toastStarred("Hiddify"), "Added Hiddify to starred");
  assert.equal(dict.en.toastUnstarred("Hiddify"), "Removed Hiddify from starred");
  assert.match(dict.fa.toastStarred("Hiddify"), /Hiddify/);
  assert.match(dict.fa.toastUnstarred("Hiddify"), /Hiddify/);
});

test("tab fade edges appear only on the side that hides tabs", () => {
  assert.deepEqual(tabFadeEdges(0, 0), { start: false, end: false });
  assert.deepEqual(tabFadeEdges(1, 0), { start: false, end: false });
  assert.deepEqual(tabFadeEdges(200, 0), { start: false, end: true });
  assert.deepEqual(tabFadeEdges(200, 100), { start: true, end: true });
  assert.deepEqual(tabFadeEdges(200, 200), { start: true, end: false });
  assert.deepEqual(tabFadeEdges(200, 8), { start: false, end: true });
  assert.deepEqual(tabFadeEdges(200, 192), { start: true, end: false });
});

test("every free-copy panel keeps its right-click menu", () => {
  // The right-click guard must allow every selector the copy guard allows, plus links and
  // buttons. If a panel is added to FREE_COPY_SELECTOR only, its context menu breaks again.
  const free = FREE_COPY_SELECTOR.split(",").map((part) => part.trim());
  const allowed = CONTEXT_ALLOW_SELECTOR.split(",").map((part) => part.trim());
  for (const selector of free) assert.ok(allowed.includes(selector), `${selector} is missing from the right-click allow list`);
  assert.ok(allowed.includes("a[href]"));
  assert.ok(allowed.includes("button"));
  for (const panel of [".intro-card", ".tips-panel", ".install-guide", ".guide-strip", ".site-footer", ".empty-state", ".not-found", ".alert", ".availability-note", ".pinned-note"]) {
    assert.ok(free.includes(panel), `${panel} must be free to copy`);
  }
});

test("OS hint in a link or saved visit accepts case and common short names", () => {
  assert.equal(normalizeOsHint("IOS"), "ios");
  assert.equal(normalizeOsHint(" Android "), "android");
  assert.equal(normalizeOsHint("macOS"), "macos");
  assert.equal(normalizeOsHint("mac"), "macos");
  assert.equal(normalizeOsHint("win"), "windows");
  assert.equal(normalizeOsHint("OpenWrt"), "openwrt");
  assert.equal(normalizeOsHint("Router"), "router");
  assert.equal(normalizeOsHint(""), "");
  assert.equal(normalizeOsHint("bogus"), "");
});

test("every catalog OS survives a shared ?os= link and a saved last visit", () => {
  // Every OS the catalog uses must map to itself: otherwise a shared ?os= link or the saved
  // last-visit tab is dropped and the page opens another tab.
  const osKeys = [...new Set(apps.flatMap((app) => app.os))];
  for (const os of osKeys) assert.equal(normalizeOsHint(os), os, `${os} must resolve to itself`);
  assert.equal(normalizeOsHint("tvOS"), "tvos");
  assert.equal(normalizeOsHint("Apple TV"), "tvos");
  assert.equal(normalizeOsHint("HarmonyOS"), "harmony");
  assert.equal(normalizeOsHint("harmony-os"), "harmony");
  assert.equal(normalizeOsHint("osx"), "macos");
  // A shared tvOS or HarmonyOS link must open that tab when the app renders it.
  assert.equal(pickDetailOs(["ios", "tvos"], normalizeOsHint("tvos"), "linux", ["ios", "tvos"]), "tvos");
  assert.equal(
    pickDetailOs(["android", "ios", "harmony", "macos"], normalizeOsHint("HarmonyOS"), "windows", ["android", "ios", "harmony", "macos"]),
    "harmony",
  );
});

test("an x86_64 Windows archive counts as 64-bit and MSVC beats MinGW", () => {
  const files = [
    { name: "shadowsocks-v1.25.0.x86_64-pc-windows-gnu.zip" },
    { name: "shadowsocks-v1.25.0.x86_64-pc-windows-msvc.zip" },
  ];
  assert.deepEqual(
    files.filter((file) => isRecommendedFile(file.name, "windows", files)).map((file) => file.name),
    ["shadowsocks-v1.25.0.x86_64-pc-windows-msvc.zip"],
  );
});

test("arch-neutral OpenWrt packages keep their full name, so translation rows stay distinct", () => {
  assert.equal(shortFileName("luci-i18n-passwall2-fa_26.12.1_all.ipk"), "luci-i18n-passwall2-fa_26.12.1_all.ipk");
  assert.equal(shortFileName("luci-app-openclash_0.48.002_all.ipk"), "luci-app-openclash_0.48.002_all.ipk");
  // A real tail after the version is still shortened.
  assert.equal(shortFileName("v2rayNG_2.3.15_x86_64.apk"), "x86_64.apk");
});

test("xz tarballs get a format badge and 32-bit ARM / bare-64 builds get an architecture", () => {
  assert.equal(fileFormat("naiveproxy-v154.0.8037.49-5-linux-x64.tar.xz"), "TXZ");
  assert.equal(fileFormat("dae-linux-x86_64.txz"), "TXZ");
  assert.match(fileDescription("v2ray-linux-arm32-v7a.zip", "v5.53.0", dict.en), /ARM 32-bit/);
  assert.match(fileDescription("naiveproxy-v1-linux-arm.tar.xz", "v1", dict.en), /ARM 32-bit/);
  assert.match(fileDescription("shadowsocks-v1.25.0.arm-unknown-linux-gnueabihf.tar.xz", "v1.25.0", dict.en), /ARM 32-bit/);
  assert.match(fileDescription("Clash.Verge_2.6.0_armhf.deb", "v2.6.0", dict.en), /ARM 32-bit/);
  assert.match(fileDescription("v2ray-linux-64-pie.zip", "v5.53.0", dict.en), /64-bit \/ x64/);
  assert.match(fileDescription("v2rayN-windows-64-desktop.zip", "7.0", dict.en), /64-bit \/ x64/);
  // arm64 is still ARM64, not ARM 32-bit, and loong64 is not x64.
  assert.match(fileDescription("v2ray-linux-arm64-v8a.zip", "v5.53.0", dict.en), /ARM64/);
  assert.doesNotMatch(fileDescription("v2ray-linux-loong64.zip", "v5.53.0", dict.en), /x64|ARM/);
});

test("a plain Linux build beats its position-independent (pie) twin", () => {
  const files = [{ name: "v2ray-linux-64-pie.zip" }, { name: "v2ray-linux-64.zip" }, { name: "v2ray-linux-arm64-v8a.zip" }];
  assert.equal(isRecommendedFile("v2ray-linux-64.zip", "linux", files), true);
  assert.equal(isRecommendedFile("v2ray-linux-64-pie.zip", "linux", files), false);
});

test("open-source and new-in-directory filters follow the data", () => {
  assert.equal(isOpenSource({ priceEn: "Free · Open source" }), true);
  assert.equal(isOpenSource({ priceEn: "Paid" }), false);
  const now = Date.parse("2027-01-10T00:00:00Z");
  assert.equal(isNewInDirectory({ added: "2026-12-31" }, now), true);
  assert.equal(isNewInDirectory({ added: "2026-10-01" }, now), false);
  assert.equal(isNewInDirectory({}, now), false);
  assert.equal(isNewInDirectory({ added: "not a date" }, now), false);
  const added = apps.filter((app) => app.added);
  assert.ok(added.length >= 10, "the 2026-12-31 update adds at least ten apps");
  for (const app of added) {
    assert.match(app.added!, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(app.links.some((link) => link.kind === "github" || link.kind === "site"), `${app.name} needs an official link`);
    if (app.added === "2026-12-31") {
      assert.equal(isOpenSource(app), true, `${app.name} should be open source`);
      assert.ok(app.links.some((link) => link.kind === "github"), `${app.name} needs its GitHub link`);
    }
  }
});

test("archived NekoBox stays out of the catalog", () => {
  assert.equal(apps.some((app) => /^nekobox/i.test(app.name)), false);
});

test("newly added apps with release files have a release from the last six months", () => {
  const releases = JSON.parse(fs.readFileSync(new URL("../src/release-manifest.json", import.meta.url), "utf8")) as Record<
    string,
    { publishedAt?: string }[]
  >;
  let checked = 0;
  for (const app of apps.filter((a) => a.added)) {
    for (const release of releases[app.name] || []) {
      if (!release.publishedAt) continue;
      const age = Date.parse(app.added!) - Date.parse(release.publishedAt);
      assert.ok(age <= 184 * 864e5, `${app.name}: release ${release.publishedAt} is older than six months at ${app.added}`);
      checked++;
    }
  }
  assert.ok(checked >= 8, "expected dated releases for the new apps");
});

test("document is RTL Persian with a mobile viewport and reduced-motion support", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const stylesheet = fs.readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  assert.match(html, /<html lang="fa" dir="rtl">/);
  assert.match(html, /name="viewport"[^>]*width=device-width/);
  assert.match(stylesheet, /prefers-reduced-motion/);
});
