import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent, type SetStateAction } from "react";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BadgeInfo,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  ChevronLeft,
  CircleHelp,
  ListChecks,
  Copy,
  ExternalLink,
  FolderGit2,
  Globe,
  Layers3,
  ListFilter,
  Users,
  Lock,
  Star,
  Search,
  ShieldCheck,
  Sparkles,
  CodeXml,
  X,
} from "lucide-react";
import { apps, type App as ClientApp, type Link, type OS } from "./data";
import { catName, dict, num, osName, visitorOs, type Lang, type Strings } from "./i18n";
import { AppleStoreIcon, GithubIcon, OsIcon, PlayIcon, SiteIcon, TelegramIcon } from "./icons";
import { isNewInDirectory, isOpenSource } from "./utils/catalog";
import { CONTEXT_ALLOW_SELECTOR, FREE_COPY_SELECTOR, SITE_BASE, appHref, appShareUrl, editDistance, liveFavorites, localeTags, normalizeOsHint, otherTabMatches, queryMatchesLiterally, tabFadeEdges, fileDescription, fileFormat, fileMatchesQuery, isChecksumFile, isNearToken, isRecommendedFile, normalize, pickDetailOs, recommendedFirst, searchRanksByScore, searchScore, shortFileName, showFileSearch, slugify } from "./utils/catalog";
import iconManifest from "./icon-manifest.json";
import releaseManifest from "./release-manifest.json";

const SUB_REPO = "https://github.com/matrixteam403-hash/v2ray-sub";
const SUB_SITE = "https://matrixteam.cv/v2ray-sub/";
const SUB_CHECKER = "https://matrixteam.cv/v2ray-sub/sub-checker/";
const MATRIX_SITE = "https://matrixteam.cv/";
const releases = releaseManifest as Record<string, Release[]>;
const icons = iconManifest as Record<string, string>;

const LangCtx = createContext<{ lang: Lang; t: Strings }>({ lang: "fa", t: dict.fa });
const useL = () => useContext(LangCtx);

const osOrder: OS[] = ["android", "ios", "windows", "macos", "linux", "tvos", "harmony", "openwrt", "router"];
const quickOsOrder: OS[] = ["android", "ios", "windows", "macos", "linux", "openwrt"];
const compactOs: Record<OS, string> = {
  android: "Android",
  ios: "iOS",
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  tvos: "tvOS",
  harmony: "HarmonyOS",
  openwrt: "OpenWrt",
  router: "Router",
};

const searchAliases: Record<OS, { fa: string; en: string }> = {
  android: { fa: "اندروید گوشی موبایل", en: "android phone mobile" },
  ios: { fa: "آیفون آیپد اپل ایفون", en: "iphone ipad apple" },
  windows: { fa: "ویندوز کامپیوتر پی‌سی", en: "windows pc computer" },
  macos: { fa: "مک مک‌بوک اپل", en: "mac macbook apple" },
  linux: { fa: "لینوکس اوبونتو دبیان", en: "linux ubuntu debian" },
  tvos: { fa: "تلویزیون اپل تی‌وی", en: "apple tv television" },
  harmony: { fa: "هارمونی هواوی", en: "harmony huawei" },
  openwrt: { fa: "اپن‌دبلیوآرتی روتر مودم", en: "openwrt router modem" },
  router: { fa: "روتر مودم", en: "router modem" },
};

const quickSearchTerms: Record<Lang, string[]> = {
  fa: ["v2rayNG", "Hiddify", "sing-box", "Shadowrocket", "اندروید", "آیفون", "ویندوز"],
  en: ["v2rayNG", "Hiddify", "sing-box", "Shadowrocket", "Android", "iPhone", "Windows"],
};

type Release = {
  tag: string;
  releaseUrl: string;
  // From the GitHub API. It is missing when the API had no answer, so never assume it exists.
  publishedAt?: string;
  assets: { platform: OS; name: string; url: string }[];
};
const FRESH_DAYS = 30;
// The newest release date of an app, or null when no release has a date.
function latestRelease(appName: string) {
  const dates = (releases[appName] || [])
    .map((release) => release.publishedAt)
    .filter((date): date is string => Boolean(date))
    .map((date) => ({ date, time: Date.parse(date) }))
    .filter((item) => Number.isFinite(item.time))
    .sort((a, b) => b.time - a.time);
  return dates[0] || null;
}
function isFresh(appName: string, now = Date.now()) {
  const latest = latestRelease(appName);
  return Boolean(latest) && now - latest!.time <= FRESH_DAYS * 864e5;
}
// CSS `scroll-behavior` cannot stop smooth scrolling driven from JavaScript (scrollTo and
// scrollIntoView take their behavior explicitly), so when the user prefers reduced motion
// every programmatic smooth scroll falls back to an instant jump.
const scrollFx = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
// Move focus to the catalog search box and flash its frame, so a keyboard shortcut shows where
// focus landed. The bob class is removed after the 650 ms animation so the focus ring stays.
function focusSearchBox() {
  const input = document.getElementById("app-search") as HTMLInputElement | null;
  if (!input) return;
  input.focus({ preventScroll: true });
  const box = input.closest(".search-box") as HTMLElement | null;
  if (!box) return;
  box.classList.remove("search-box--pulse");
  void box.offsetWidth;
  box.classList.add("search-box--pulse");
  window.setTimeout(() => box.classList.remove("search-box--pulse"), 650);
}
// On phones the filter strips scroll sideways. Bring a chosen chip into view with a horizontal
// scroll only, so choosing an OS from a shortcut never jumps the page vertically. The sign of
// scrollLeft in RTL differs between engines, so measure one step instead of assuming it.
function revealChip(strip: HTMLElement, chip: HTMLElement) {
  if (strip.scrollWidth <= strip.clientWidth + 1) return;
  const stripRect = strip.getBoundingClientRect();
  const chipRect = chip.getBoundingClientRect();
  if (chipRect.left >= stripRect.left && chipRect.right <= stripRect.right) return;
  // Positive dx moves the content to the right, negative moves it to the left.
  const dx = chipRect.left < stripRect.left ? stripRect.left - chipRect.left + 8 : stripRect.right - chipRect.right - 8;
  // Scroll by a known amount and measure how far the chip moves, so both RTL scrollLeft
  // conventions work (Chrome/Firefox use negative values at the start, Safari positive) and a
  // clamped edge position is detected. A two-sided probe is needed: at the RTL start edge +10
  // clamps to zero, so the fallback probes the other side.
  const start = strip.scrollLeft;
  let delta = 10;
  strip.scrollLeft = start + delta;
  let actual = strip.scrollLeft - start;
  let moved = chip.getBoundingClientRect().left - chipRect.left;
  if (Math.abs(moved) < 0.01 || actual === 0) {
    delta = -10;
    strip.scrollLeft = start + delta;
    actual = strip.scrollLeft - start;
    moved = chip.getBoundingClientRect().left - chipRect.left;
  }
  strip.scrollLeft = start;
  if (Math.abs(moved) < 0.01 || actual === 0) return;
  strip.scrollLeft = start + (dx * actual) / moved;
}
// "8 days ago" in both languages, with Persian digits on the Persian page.
function agoLabel(date: string, lang: Lang) {
  const days = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 864e5));
  if (lang === "en") return days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
  if (days === 0) return "امروز";
  if (days === 1) return "۱ روز پیش";
  return `${days.toLocaleString("fa-IR")} روز پیش`;
}
type FileAsset = Release["assets"][number] & { tag: string };
type SourceFilter = "all" | "play" | "appstore" | "github-files" | "favorites" | "fresh" | "open" | "new";
function sourceFilterLabel(filter: SourceFilter, t: Strings) {
  if (filter === "github-files") return t.sourceGithub;
  if (filter === "play") return t.sourcePlay;
  if (filter === "appstore") return t.sourceAppstore;
  if (filter === "favorites") return t.sourceFavorites;
  if (filter === "fresh") return t.sourceFresh;
  if (filter === "open") return t.sourceOpen;
  if (filter === "new") return t.sourceNew;
  return t.allSources;
}
type SortMode = "default" | "name" | "platforms" | "direct" | "starred" | "recent";
type CatalogFilters = {
  query: string;
  os: OS | "all";
  cat: ClientApp["cat"] | "all";
  sourceFilter: SourceFilter;
  sort: SortMode;
};
const defaultFilters: CatalogFilters = {
  query: "",
  os: "all",
  cat: "all",
  sourceFilter: "all",
  sort: "default",
};

function sortModeLabel(sort: SortMode, t: Strings) {
  if (sort === "name") return t.sortName;
  if (sort === "platforms") return t.sortPlatforms;
  if (sort === "direct") return t.sortDirect;
  if (sort === "starred") return t.sortStarred;
  if (sort === "recent") return t.sortRecent;
  return t.sortDefault;
}

const FAVORITES_KEY = "matrix-vpn-favorites";
function readFavorites(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    const list = Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string") : [];
    // Drop names that left the catalog (NekoBox) and duplicates once, on load, and write the
    // cleaned list back: every count, rank and move button then works on real apps only.
    const live = liveFavorites(list, apps);
    if (live.length !== list.length) writeFavorites(live);
    return live;
  } catch {
    return [];
  }
}
function writeFavorites(names: string[]) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(names));
  } catch {
    /* storage unavailable */
  }
}

const LAST_VISIT_KEY = "matrix-vpn-last-app";
type LastVisit = { name: string; at: number; os?: OS };
function readLastVisit(): LastVisit | null {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_VISIT_KEY) || "null");
    if (raw && typeof raw.name === "string" && typeof raw.at === "number") {
      // Old records have no os; an unknown or bad value is dropped instead of failing the read.
      const os = typeof raw.os === "string" ? normalizeOsHint(raw.os) : "";
      return os ? { name: raw.name, at: raw.at, os } : { name: raw.name, at: raw.at };
    }
  } catch {
    /* bad value */
  }
  return null;
}
function writeLastVisit(value: LastVisit) {
  try {
    localStorage.setItem(LAST_VISIT_KEY, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

function appSubtitle(app: ClientApp, lang: Lang) {
  if (lang === "fa") return app.fa;
  if (app.aliasEn) return app.aliasEn;
  if (app.alias && /^[\x20-\x7E]+$/.test(app.alias)) return app.alias;
  return app.coreEn;
}

function linkLabel(link: Link, lang: Lang) {
  if (!link.label) return "";
  return lang === "fa" ? link.label : link.labelEn || link.label;
}

function Highlight({ text, term }: { text: string; term: string }) {
  const needle = normalize(term);
  if (!needle) return <>{text}</>;
  // Match on a normalized copy but cut the original text, so the shown text keeps its case and accents.
  const hay = normalize(text);
  const at = hay.indexOf(needle);
  if (at === -1 || hay.length !== text.length) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  );
}

function decodeSlug(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}
const isApplePlatform =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
function hasReleaseFiles(appName: string) {
  const list = releases[appName] || [];
  return list.some((r) => r.assets.length > 0);
}

function MatrixMark() {
  return (
    <span className="matrix-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" fill="none">
        <path d="M7.2 26V10.2h4.4l6.4 8.4 6.4-8.4h4.4V26h-4.5v-9.1L18 25l-6.3-8.1V26H7.2Z" fill="currentColor" />
        <path d="M7 7.4V5.8h5.2M29 28.6v1.6h-5.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function PlayBrand({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 34" fill="none" aria-hidden="true">
      <path d="M2.1 1.45c-.56.56-.9 1.43-.9 2.56v25.98c0 1.13.34 2 .9 2.56l.14.13 14.55-15.51v-.37L2.24 1.32l-.14.13Z" fill="#4AC7F0" />
      <path d="m21.63 22.35-4.84-5.18v-.37l4.84-5.18.11.07 5.73 3.48c1.64.99 1.64 2.61 0 3.61l-5.73 3.5-.11.07Z" fill="#FFD641" />
      <path d="m21.74 22.28-4.95-5.29L2.1 32.55c.54.61 1.44.69 2.46.07l17.18-10.34Z" fill="#F04F59" />
      <path d="M21.74 11.69 4.56 1.35C3.54.73 2.64.81 2.1 1.42l14.69 15.57 4.95-5.3Z" fill="#45D38B" />
    </svg>
  );
}

function AppIcon({ app, size = "regular" }: { app: ClientApp; size?: "regular" | "large" | "tiny" }) {
  const filename = icons[app.name];
  const [broken, setBroken] = useState(false);
  return (
    <span className={`app-icon app-icon--${size}`} aria-hidden="true">
      {filename && !broken ? (
        <img
          src={`${import.meta.env.BASE_URL}app-icons/${filename}`}
          alt=""
          loading={size === "large" ? "eager" : "lazy"}
          decoding="async"
          onError={() => setBroken(true)}
        />
      ) : (
        <span className="app-icon-fallback">{app.name.slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  );
}

function Header({
  section,
  scrolled,
  onCatalog,
  onGuide,
  onTeam,
  lang,
  onLang,
}: {
  section: "guide" | "team" | null;
  scrolled: boolean;
  onCatalog: () => void;
  onGuide: () => void;
  onTeam: () => void;
  lang: Lang;
  onLang: (lang: Lang) => void;
}) {
  const { t } = useL();
  return (
    <header className={`site-header ${scrolled ? "site-header--scrolled" : ""}`}>
      <div className="shell header-inner">
        <a className="brand" href="#/" aria-label={t.brandName}>
          <MatrixMark />
          <span className="brand-text">
            <strong>{t.brandName}</strong>
            <small dir="ltr">{t.brandSub}</small>
          </span>
        </a>
        <nav className="desktop-nav" aria-label={t.navApps}>
          <button type="button" onClick={onCatalog} className={!section ? "nav-active" : ""} aria-current={!section ? "page" : undefined}>
            {t.navApps}
          </button>
          <button type="button" onClick={onGuide} className={section === "guide" ? "nav-active" : ""} aria-current={section === "guide" ? "location" : undefined}>
            {t.navGuide}
          </button>
          <button type="button" onClick={onTeam} className={section === "team" ? "nav-active" : ""} aria-current={section === "team" ? "location" : undefined}>
            {t.navTeam}
          </button>
          <a href={SUB_CHECKER} target="_blank" rel="noreferrer noopener">
            {t.navChecker} <ArrowUpRight size={13} />
          </a>
        </nav>
        <nav className="mobile-nav" aria-label={t.navApps}>
          <button type="button" onClick={onCatalog} aria-label={t.navApps} title={t.navApps}>
            <Layers3 size={14} />
            <span>{t.navApps}</span>
          </button>
          <button type="button" onClick={onGuide} aria-label={t.navGuide} title={t.navGuide}>
            <BookOpen size={14} />
            <span>{t.navGuide}</span>
          </button>
          <button type="button" onClick={onTeam} aria-label={t.navTeam} title={t.navTeam}>
            <Users size={14} />
            <span>{t.navTeam}</span>
          </button>
          <a href={SUB_CHECKER} target="_blank" rel="noreferrer noopener" aria-label={t.navChecker} title={t.navChecker}>
            <ShieldCheck size={14} aria-hidden="true" />
            <span>{t.navChecker}</span>
          </a>
        </nav>
        <span className="header-spacer" />
        <div className="lang-switch" role="group" aria-label={t.langLabel}>
          <button type="button" className={lang === "fa" ? "on" : ""} aria-pressed={lang === "fa"} onClick={() => onLang("fa")} lang="fa" title={t.langSwitchHint}>
            فا
          </button>
          <button type="button" className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => onLang("en")} lang="en" title={t.langSwitchHint}>
            EN
          </button>
        </div>
        <a className="header-link" href={SUB_REPO} target="_blank" rel="noreferrer noopener" aria-label={t.freeConfig} title={t.freeConfig}>
          <GithubIcon className="header-github" />
          <span>{t.freeConfig}</span>
          <ArrowUpRight size={14} className="header-arrow" />
        </a>
      </div>
    </header>
  );
}

function cardSourceLabel(kind: Link["kind"], t: Strings) {
  if (kind === "site") return t.srcWebsite;
  if (kind === "telegram") return t.srcTelegramLabel;
  if (kind === "direct") return t.srcDirect;
  if (kind === "reference") return t.srcReferenceLabel;
  if (kind === "play") return "Google Play";
  if (kind === "appstore") return "App Store";
  if (kind === "github") return "GitHub";
  if (kind === "microsoft") return "Microsoft Store";
  return "F-Droid";
}

function SourceGlyph({ kind, className = "" }: { kind: Link["kind"]; className?: string }) {
  if (kind === "play") return <PlayIcon className={className} />;
  if (kind === "appstore") return <AppleStoreIcon className={className} />;
  if (kind === "github") return <GithubIcon className={className} />;
  if (kind === "telegram") return <TelegramIcon className={className} />;
  if (kind === "site" || kind === "reference") return <SiteIcon className={className} />;
  if (kind === "microsoft") return <OsIcon.windows className={className} />;
  if (kind === "fdroid") return <OsIcon.android className={className} />;
  return <ArrowDownToLine className={className} />;
}

function onCardPointerMove(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

function AppCard({
  app,
  index = 0,
  term = "",
  osHint,
  onBeforeOpen,
  starred = false,
  onStar,
}: {
  app: ClientApp;
  index?: number;
  term?: string;
  osHint?: OS | "all";
  onBeforeOpen?: () => void;
  starred?: boolean;
  onStar?: (name: string) => void;
}) {
  const { lang, t } = useL();
  const allSourceKinds = [...new Set(app.links.filter((link) => link.kind !== "direct").map((link) => link.kind))];
  const sourceKinds = allSourceKinds.slice(0, 3);
  const extraSources = allSourceKinds.slice(3);
  const directReady = hasReleaseFiles(app.name);
  const visibleOs = osOrder.filter((os) => app.os.includes(os) && !(os === "router" && app.os.includes("openwrt")));
  const displayOs = visibleOs.slice(0, 4);
  const extraOs = visibleOs.slice(4);

  return (
    <article
      onPointerMove={onCardPointerMove}
      style={{ "--stagger": Math.min(index, 11) } as CSSProperties}
      className={`app-card${starred ? " app-card--starred" : ""}`}
    >
      {onStar && (
        <button
          type="button"
          className="card-star"
          aria-pressed={starred}
          aria-label={starred ? t.unstarApp(app.name) : t.starApp(app.name)}
          title={starred ? t.unstarApp(app.name) : t.starApp(app.name)}
          onClick={() => onStar(app.name)}
        >
          <Star size={15} aria-hidden="true" fill={starred ? "currentColor" : "none"} />
        </button>
      )}
      <a href={appHref(app, osHint)} onClick={onBeforeOpen} className="card-link" aria-label={t.cardAria(app.name)}>
      <div className="card-top">
        <AppIcon app={app} />
        <div className="card-title">
          <strong dir="ltr">
            <Highlight text={app.name} term={term} />
          </strong>
          <span dir={lang === "fa" ? undefined : "ltr"}>{appSubtitle(app, lang)}</span>
        </div>
        <span className="card-category">{catName(lang, app.cat).split(" /")[0]}</span>
      </div>
      <p className="card-description">{lang === "fa" ? app.desc : app.descEn}</p>
      <div className="card-platforms" role="group" aria-label={t.cardPlatformsAria}>
        {isNewInDirectory(app) && (
          <span className="card-new" title={t.newBadgeTitle}>
            <Sparkles size={11} aria-hidden="true" />
            {t.newBadge}
          </span>
        )}
        {displayOs.map((os) => {
          const Icon = OsIcon[os];
          return (
            <span className="platform-mini" key={os} title={osName(lang, os)}>
              <Icon />
              <span dir="ltr">{compactOs[os]}</span>
            </span>
          );
        })}
        {extraOs.length > 0 && (
          <span
            className="platform-mini platform-mini--more"
            aria-label={t.moreLabel(extraOs.length, extraOs.map((o) => osName(lang, o)).join(lang === "fa" ? "، " : ", "))}
            title={extraOs.map((o) => osName(lang, o)).join(lang === "fa" ? "، " : ", ")}
          >
            {t.moreShort(extraOs.length)}
          </span>
        )}
      </div>
      <div className="card-bottom">
        <span className="card-sources">
          {sourceKinds.map((kind) => (
            <span key={kind} className={`source-dot source-dot--${kind}`} title={cardSourceLabel(kind, t)}>
              <SourceGlyph kind={kind} />
            </span>
          ))}
          {extraSources.length > 0 && (
            <span className="source-more" aria-hidden="true">+{extraSources.length}</span>
          )}
          {directReady ? (
            <span className="direct-pill">{t.directPill}</span>
          ) : (
            <span className="source-caption">{sourceKinds.length ? t.sourcePaths : t.appInfo}</span>
          )}
          {latestRelease(app.name) && (
            <span className="card-updated" title={t.releaseDateTitle}>
              <Clock size={11} aria-hidden="true" />
              {agoLabel(latestRelease(app.name)!.date, lang)}
            </span>
          )}
        </span>
        <span className="card-more" aria-hidden="true">
          {t.cardMore} <ArrowLeft size={14} className="dir-flip" />
        </span>
      </div>
      </a>
    </article>
  );
}

function Promo({ compact = false }: { compact?: boolean }) {
  const { lang, t } = useL();
  return (
    <aside className={`promo ${compact ? "promo--compact" : ""}`}>
      <div className="promo-decoration" aria-hidden="true">
        <FolderGit2 />
      </div>
      <div className="promo-topline">
        <span className="promo-icon">
          <GithubIcon />
        </span>
        <span dir={lang === "fa" ? "rtl" : "ltr"}>
          {lang === "fa" ? t.promoToplineFa : t.promoTopline}
        </span>
      </div>
      <h2>{compact ? t.promoTitleCompact : t.promoTitle}</h2>
      <p>{t.promoP}</p>
      <div className="promo-actions">
        <a href={SUB_REPO} target="_blank" rel="noreferrer noopener">
          {t.promoRepo} <ArrowUpRight size={15} />
        </a>
        <a href={SUB_SITE} target="_blank" rel="noreferrer noopener" className="promo-site">
          {t.promoSite}
        </a>
      </div>
      <div className="promo-sub-links">
        <a className="promo-sub-link" href={SUB_CHECKER} target="_blank" rel="noreferrer noopener">
          <ShieldCheck />
          <span>
            {t.promoSub}
            <small>{t.promoSubSmall}</small>
          </span>
          <ArrowUpRight size={13} className="chev" />
        </a>
      </div>
    </aside>
  );
}

function HeroTile({ app }: { app: ClientApp }) {
  const file = icons[app.name];
  const [broken, setBroken] = useState(false);
  if (!file || broken) return <span>{app.name.slice(0, 1)}</span>;
  return (
    <img
      src={`${import.meta.env.BASE_URL}app-icons/${file}`}
      alt=""
      onError={() => setBroken(true)}
    />
  );
}

function HeroArt() {
  const names = ["v2rayNG", "Hiddify", "sing-box", "Shadowrocket", "Clash Verge Rev"];
  const picks = names.map((n) => apps.find((a) => a.name === n)).filter(Boolean) as ClientApp[];
  if (picks.length < 5) return null;
  const tile = (app: ClientApp, cls: string) => (
    <div className={`art-card ${cls}`} key={cls}>
      <HeroTile app={app} />
    </div>
  );
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="art-orbit outer" />
      <div className="art-orbit inner" />
      {tile(picks[0], "art-main")}
      {tile(picks[1], "art-a")}
      {tile(picks[2], "art-b")}
      {tile(picks[3], "art-c")}
      {tile(picks[4], "art-d")}
      <span className="art-dot dot-one" />
      <span className="art-dot dot-two" />
    </div>
  );
}

function Home({
  filters,
  setFilters,
  onBeforeOpenApp,
  favorites,
  onStar,
  lastVisit,
}: {
  filters: CatalogFilters;
  setFilters: Dispatch<SetStateAction<CatalogFilters>>;
  onBeforeOpenApp: () => void;
  favorites: string[];
  onStar: (name: string) => void;
  lastVisit: LastVisit | null;
}) {
  const { lang, t } = useL();
  const { query, os, cat, sourceFilter, sort } = filters;
  const setQuery = (val: string) => setFilters((f) => ({ ...f, query: val }));
  const setOs = (val: OS | "all") => setFilters((f) => ({ ...f, os: val }));
  const setCat = (val: ClientApp["cat"] | "all") => setFilters((f) => ({ ...f, cat: val }));
  const setSourceFilter = (val: SourceFilter) => setFilters((f) => ({ ...f, sourceFilter: val }));
  const setSort = (val: SortMode) => setFilters((f) => ({ ...f, sort: val }));
  const inputRef = useRef<HTMLInputElement>(null);

  const osFilterRef = useRef<HTMLDivElement>(null);
  const onOsFilterKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const buttons = Array.from(osFilterRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (current === -1) return;
    event.preventDefault();
    // In RTL the visual order is reversed, so ArrowRight moves to the previous button.
    const forward = event.key === "ArrowRight" ? (lang === "fa" ? -1 : 1) : event.key === "ArrowLeft" ? (lang === "fa" ? 1 : -1) : 0;
    const next =
      event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (current + forward + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };
  // On phones the OS filter strip scrolls sideways. When a far OS is chosen from a shortcut
  // (the hero quick pills) or with the keyboard, bring its chip into view so the active filter
  // is visible in the strip. "all" is skipped so the first render never scrolls the strip.
  useEffect(() => {
    if (os === "all") return;
    const strip = osFilterRef.current;
    const chip = strip?.querySelector<HTMLElement>("button.selected");
    if (strip && chip) revealChip(strip, chip);
  }, [os, lang]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const native = event as KeyboardEvent & { isComposing?: boolean; keyCode?: number };
      if (native.isComposing || native.keyCode === 229) return;
      // The keydown target can be document/window when nothing focusable is active.
      const target = event.target;
      const isTyping = target instanceof Element && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("catalog")?.scrollIntoView({ behavior: scrollFx() });
        focusSearchBox();
      } else if (event.key === "/" && !isTyping) {
        event.preventDefault();
        document.getElementById("catalog")?.scrollIntoView({ behavior: scrollFx() });
        focusSearchBox();
      } else if (event.key === "Escape" && (document.activeElement === inputRef.current || query)) {
        // Escape clears the search from anywhere, so a keyboard user is never stuck with a hidden filter.
        if (query) {
          setFilters((f) => ({ ...f, query: "" }));
          inputRef.current?.focus();
        } else {
          inputRef.current?.blur();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [query, setFilters]);

  // Every field the catalog search reads, normalized once so the filter and the typo note share
  // exactly the same text.
  const appHaystack = (app: ClientApp) =>
    normalize(
      [
        app.name,
        app.fa,
        app.alias || "",
        app.desc,
        app.descEn,
        app.core,
        app.coreEn,
        app.price,
        app.priceEn,
        ...app.os,
        ...app.os.map(
          (o) => `${osName("fa", o)} ${osName("en", o)} ${searchAliases[o].fa} ${searchAliases[o].en}`,
        ),
      ].join(" "),
    );
  // The catalog filter as one function. The empty state calls it again with one filter skipped,
  // so it can tell the visitor which single filter hides the results for the typed search.
  const filterApps = (skip?: "os" | "cat" | "source") => {
    const term = normalize(query);
    return apps.filter((app) => {
      if (skip !== "source") {
        if (sourceFilter === "favorites" && !favorites.includes(app.name)) return false;
        if (sourceFilter === "play" && !app.links.some((l) => l.kind === "play")) return false;
        if (sourceFilter === "appstore" && !app.links.some((l) => l.kind === "appstore")) return false;
        if (sourceFilter === "github-files" && !hasReleaseFiles(app.name)) return false;
        if (sourceFilter === "fresh" && !isFresh(app.name)) return false;
        if (sourceFilter === "open" && !isOpenSource(app)) return false;
        if (sourceFilter === "new" && !isNewInDirectory(app)) return false;
      }
      if (skip !== "os" && os !== "all" && !app.os.includes(os)) return false;
      if (skip !== "cat" && cat !== "all" && app.cat !== cat) return false;
      if (!term) return true;
      const haystack = appHaystack(app);
      if (haystack.replace(/ /g, "").includes(term.replace(/ /g, ""))) return true;
      const tokens = term.split(" ").filter((token) => token.length >= 3);
      return tokens.length > 0 && tokens.every((token) => isNearToken(token, haystack));
    });
  };

  const results = useMemo(() => {
    const term = normalize(query);
    const matches = filterApps();
    if (term && searchRanksByScore(sort)) {
      // With a search term, rank by match quality first so the closest app is on top. Any explicit
      // sort the visitor picked (A-Z, newest, ...) still wins while the search box has text.
      return [...matches].sort((a, b) => searchScore(b, term) - searchScore(a, term) || a.name.localeCompare(b.name));
    }
    if (sort === "name") return [...matches].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "starred") {
      // My order: starred apps first, in the order they were starred (the detail page can change it),
      // then the rest by name. indexOf is -1 for an unstarred app, so push those to the end.
      const rank = (name: string) => {
        const index = favorites.indexOf(name);
        return index === -1 ? Number.MAX_SAFE_INTEGER : index;
      };
      return [...matches].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
    }
    if (sort === "platforms") return [...matches].sort((a, b) => b.os.length - a.os.length);
    if (sort === "direct") {
      return [...matches].sort((a, b) => Number(hasReleaseFiles(b.name)) - Number(hasReleaseFiles(a.name)));
    }
    if (sort === "recent") {
      // Newest release first. Apps without a date always go last, never as if they were old or new.
      const time = (name: string) => latestRelease(name)?.time ?? -Infinity;
      return [...matches].sort((a, b) => time(b.name) - time(a.name) || a.name.localeCompare(b.name));
    }
    return matches;
  }, [query, os, cat, sourceFilter, sort, favorites]);

  // A query that reaches its results only through typo tolerance ("هدیفای" for Hiddify) has no
  // literal hit in any card. Say that the closest spelling is shown, so a surprise match does not
  // look like a wrong result; a direct hit clears the note.
  const nearQuery = useMemo(() => {
    if (!normalize(query).trim() || !results.length) return "";
    return results.some((app) => queryMatchesLiterally(appHaystack(app), query)) ? "" : query.trim();
  }, [results, query]);

  // When nothing matches, suggest real app names that share a prefix with the typed text.
  const nearbyTerms = useMemo(() => {
    const term = normalize(query);
    if (!term || results.length) return [];
    const prefix = term.slice(0, Math.max(2, Math.min(term.length, 4)));
    const names = apps
      .map((app) => app.name)
      .filter((name) => normalize(name).includes(prefix))
      .sort((a, b) => a.length - b.length);
    return [...new Set(names)].slice(0, 3);
  }, [query, results]);

  // A search or a set of filters can find nothing while the same search with one filter removed
  // finds apps. Name the single filter whose removal brings results back, so the visitor keeps the
  // typed query, the sort order and the starred list instead of clearing every filter and typing
  // again. The hint also works with an empty search: before this it was hidden unless a query was
  // typed, so a filter-only dead end offered only "clear all filters" and lost the other choices.
  const relaxOptions = useMemo(() => {
    const options: { key: "os" | "cat" | "source"; label: string; count: number }[] = [];
    if (results.length) return options;
    if (os !== "all") {
      const count = filterApps("os").length;
      if (count) options.push({ key: "os", label: t.emptyRelaxOs, count });
    }
    if (cat !== "all") {
      const count = filterApps("cat").length;
      if (count) options.push({ key: "cat", label: t.emptyRelaxCat, count });
    }
    if (sourceFilter !== "all") {
      const count = filterApps("source").length;
      if (count) options.push({ key: "source", label: t.emptyRelaxSource, count });
    }
    return options;
  }, [results, query, os, cat, sourceFilter, lang, t, favorites]);

  const counts = useMemo(
    () =>
      Object.fromEntries(osOrder.map((item) => [item, apps.filter((app) => app.os.includes(item)).length])) as Record<
        OS,
        number
      >,
    [],
  );

  const playTotal = useMemo(() => apps.filter((a) => a.links.some((l) => l.kind === "play")).length, []);
  const appStoreTotal = useMemo(() => apps.filter((a) => a.links.some((l) => l.kind === "appstore")).length, []);
  const directTotal = useMemo(() => apps.filter((a) => hasReleaseFiles(a.name)).length, []);
  const freshTotal = useMemo(() => apps.filter((a) => isFresh(a.name)).length, []);
  const openTotal = useMemo(() => apps.filter((a) => isOpenSource(a)).length, []);
  const newTotal = useMemo(() => apps.filter((a) => isNewInDirectory(a)).length, []);
  // Count only starred names that still exist in the catalog: a renamed or removed app would
  // otherwise keep inflating the chip, while the filter itself only matches catalog apps.
  const favoritesTotal = useMemo(() => apps.filter((a) => favorites.includes(a.name)).length, [favorites]);
  const heroStats = useMemo(() => {
    const platformSet = new Set<OS>();
    apps.forEach((app) => app.os.forEach((item) => platformSet.add(item)));
    const releaseFiles = Object.values(releases).reduce(
      (sum, list) => sum + list.reduce((subtotal, release) => subtotal + release.assets.length, 0),
      0,
    );
    const directLinks = apps.reduce(
      (sum, app) => sum + app.links.filter((link) => link.kind === "direct").length,
      0,
    );
    return { platforms: platformSet.size, directFiles: releaseFiles + directLinks };
  }, []);

  // A space-only query is "no query": it must not count as an active filter or draw a «» chip.
  const active = os !== "all" || cat !== "all" || sourceFilter !== "all" || query.trim() !== "" || sort !== "default";
  // The chip row holds only one-click-removable filters, including a non-default sort order, so it
  // never renders an empty group or a phantom gap.
  const hasFilterChips = os !== "all" || cat !== "all" || sourceFilter !== "all" || query.trim() !== "" || sort !== "default";
  const clear = () => setFilters(defaultFilters);

  const quickSelectOs = (targetOs: OS) => {
    setOs(targetOs);
    document.getElementById("catalog")?.scrollIntoView({ behavior: scrollFx() });
  };

  return (
    <>
      <main id="main-content" tabIndex={-1}>
        <section className="hero shell" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="hero-kicker" dir="ltr">
              <span /> <b>MATRIX TEAM</b> <i /> <b>VPN DIRECTORY</b>
            </div>
            <h1 id="hero-title">
              {t.heroH1a} <em>{t.heroH1b}</em>
            </h1>
            <p>{t.heroP}</p>
            <ul className="hero-points">
              {t.heroPoints.map((point) => (
                <li key={point}>
                  <Check size={13} aria-hidden="true" /> {point}
                </li>
              ))}
            </ul>
            <div className="hero-actions">
              <button
                type="button"
                className="hero-action primary"
                onClick={() => document.getElementById("catalog")?.scrollIntoView({ behavior: scrollFx() })}
              >
                {t.heroBrowse} <ArrowDown size={15} />
              </button>
              <button
                type="button"
                className="hero-action secondary"
                onClick={() => document.getElementById("guide")?.scrollIntoView({ behavior: scrollFx() })}
              >
                {t.heroGuide}
              </button>
            </div>
            <div className="hero-stats" role="list">
              <span className="stat" role="listitem">
                <b>{num(apps.length, lang)}</b> {t.statApps}
              </span>
              <span className="stat" role="listitem">
                <b>{num(heroStats.platforms, lang)}</b> {t.statPlatforms}
              </span>
              <span className="stat" role="listitem">
                <b>{num(heroStats.directFiles, lang)}</b> {t.statDirect}
              </span>
            </div>
            <div className="hero-quick-os" role="group" aria-label={t.quickLabel}>
              <span className="hero-quick-label">{t.quickLabel}</span>
              <div className="hero-quick-pills">
                {quickOsOrder.map((item) => {
                  const Icon = OsIcon[item];
                  return (
                    <button
                      type="button"
                      key={item}
                      className={os === item ? "active" : ""}
                      onClick={() => quickSelectOs(item)}
                    >
                      <Icon />
                      <span dir="ltr">{compactOs[item]}</span>
                      <small>{num(counts[item], lang)}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <HeroArt />
        </section>

        <div className="alert shell" role="note">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          </svg>
          <span>{t.warn}</span>
        </div>

        <section className="intro-grid shell" aria-labelledby="how-title">
          <h2 id="how-title" className="sr-only">{t.heroGuide}</h2>
          {t.intro.map((step) => (
            <article className="intro-card" key={step.n}>
              <span className="intro-num" dir="ltr">{step.n}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </section>

        <section id="catalog" className="catalog shell" aria-labelledby="catalog-title">
          <div className="section-title">
            <span className="section-eyebrow" dir={lang === "fa" ? "rtl" : "ltr"}>{t.catalogEyebrow}</span>
            <h2 id="catalog-title">
              {t.dirTitle} <span className="section-symbol">✳</span>
            </h2>
            <p>{t.dirSub}</p>
          </div>

          <div className="search-row">
            <div className="search-box">
              <Search size={20} aria-hidden="true" />
              <label className="sr-only" htmlFor="app-search">
                {t.searchLabel}
              </label>
              <input
                id="app-search"
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  // Enter opens the top result so a keyboard user doesn't have to find the card.
                  if (event.key !== "Enter") return;
                  // A Persian IME confirms its composition with Enter: that press must only
                  // commit the word, never open a result. (isComposing or keyCode 229.)
                  if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                  // With an empty search there is no query to resolve: Enter must not jump to
                  // the first app of the whole list (a focused box plus Enter is not a search).
                  if (!query.trim()) return;
                  const first = results[0];
                  if (!first) return;
                  onBeforeOpenApp();
                  window.location.hash = appHref(first, os);
                }}
                                  placeholder={t.searchPlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                />
              {query ? (
                <button
                  type="button"
                  className="search-clear"
                  aria-label={t.searchClear}
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                >
                  <X size={16} />
                </button>
              ) : (
                <kbd dir="ltr">{isApplePlatform ? "⌘ K" : "Ctrl K"}</kbd>
              )}
            </div>
            <label className="sort-box">
              <ListFilter size={17} />
              <span>{t.sortLabel}</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortMode)}
                aria-label={t.sortAria}
              >
                <option value="default">{t.sortDefault}</option>
                <option value="name">{t.sortName}</option>
                <option value="platforms">{t.sortPlatforms}</option>
                <option value="direct">{t.sortDirect}</option>
                <option value="starred">{t.sortStarred}</option>
                <option value="recent">{t.sortRecent}</option>
              </select>
              <ChevronDown size={14} />
            </label>
          </div>

          {nearQuery && (
            <p key={nearQuery} className="search-near-note">
              <Sparkles size={14} aria-hidden="true" />
              <span>{t.searchNear(nearQuery)}</span>
            </p>
          )}

          <div className="filter-block filter-dock">
            <div className="filter-label">
              {t.osFilterLabel} <span>{t.osFilterHint}</span>
            </div>
            <div className="filter-bar">
            <div
              className="platform-filter"
              role="group"
              aria-label={t.osFilterAria}
              ref={osFilterRef}
              onKeyDown={onOsFilterKey}
            >
              <button
                type="button"
                className={os === "all" ? "selected" : ""}
                aria-pressed={os === "all"}
                onClick={() => setOs("all")}
              >
                {t.all} <small>{num(apps.length, lang)}</small>
              </button>
              {osOrder.map((item) => {
                const Icon = OsIcon[item];
                return (
                  <button
                    type="button"
                    key={item}
                    className={os === item ? "selected" : ""}
                    aria-pressed={os === item}
                    onClick={() => setOs(os === item ? "all" : item)}
                  >
                    <Icon />
                    <span dir="ltr">{compactOs[item]}</span>
                    <small>{num(counts[item], lang)}</small>
                  </button>
                );
              })}
            </div>
            <div className="category-filter" role="group" aria-label={t.catAria}>
              {(["all", "mobile", "desktop", "apple", "router", "tool"] as const).map((item) => (
                <button
                  type="button"
                  key={item}
                  className={cat === item ? "active" : ""}
                  aria-pressed={cat === item}
                  onClick={() => setCat(item === "all" || cat === item ? "all" : item)}
                >
                  {item === "all" ? t.allCats : catName(lang, item).split(" /")[0]}
                </button>
              ))}
            </div>
            </div>
          </div>

          <div className="results-bar">
            <div className="filter-pills-group">
              <div className="source-filter" role="group" aria-label={t.sourceAria}>
                <button
                  type="button"
                  className={sourceFilter === "all" ? "active" : ""}
                  aria-pressed={sourceFilter === "all"}
                  onClick={() => setSourceFilter("all")}
                >
                  {t.allSources}
                </button>
                <button
                  type="button"
                  className={sourceFilter === "play" ? "active" : ""}
                  aria-pressed={sourceFilter === "play"}
                  onClick={() => setSourceFilter(sourceFilter === "play" ? "all" : "play")}
                >
                  <PlayIcon /> {t.sourcePlay} <small>{num(playTotal, lang)}</small>
                </button>
                <button
                  type="button"
                  className={sourceFilter === "appstore" ? "active" : ""}
                  aria-pressed={sourceFilter === "appstore"}
                  onClick={() => setSourceFilter(sourceFilter === "appstore" ? "all" : "appstore")}
                >
                  <AppleStoreIcon /> {t.sourceAppstore} <small>{num(appStoreTotal, lang)}</small>
                </button>
                <button
                  type="button"
                  className={sourceFilter === "github-files" ? "active" : ""}
                  aria-pressed={sourceFilter === "github-files"}
                  onClick={() => setSourceFilter(sourceFilter === "github-files" ? "all" : "github-files")}
                >
                  <GithubIcon /> {t.sourceGithub} <small>{num(directTotal, lang)}</small>
                </button>
                <button
                  type="button"
                  className={sourceFilter === "favorites" ? "active" : ""}
                  aria-pressed={sourceFilter === "favorites"}
                  onClick={() => setSourceFilter(sourceFilter === "favorites" ? "all" : "favorites")}
                >
                  <Star size={13} aria-hidden="true" /> {t.sourceFavorites} <small>{num(favoritesTotal, lang)}</small>
                </button>
                {freshTotal > 0 && (
                  <button
                    type="button"
                    className={sourceFilter === "fresh" ? "active" : ""}
                    aria-pressed={sourceFilter === "fresh"}
                    onClick={() => setSourceFilter(sourceFilter === "fresh" ? "all" : "fresh")}
                  >
                    <Clock size={13} aria-hidden="true" /> {t.sourceFresh} <small>{num(freshTotal, lang)}</small>
                  </button>
                )}
                <button
                  type="button"
                  className={sourceFilter === "open" ? "active" : ""}
                  aria-pressed={sourceFilter === "open"}
                  onClick={() => setSourceFilter(sourceFilter === "open" ? "all" : "open")}
                >
                  <CodeXml size={13} aria-hidden="true" /> {t.sourceOpen} <small>{num(openTotal, lang)}</small>
                </button>
                {newTotal > 0 && (
                  <button
                    type="button"
                    className={sourceFilter === "new" ? "active" : ""}
                    aria-pressed={sourceFilter === "new"}
                    onClick={() => setSourceFilter(sourceFilter === "new" ? "all" : "new")}
                  >
                    <Sparkles size={13} aria-hidden="true" /> {t.sourceNew} <small>{num(newTotal, lang)}</small>
                  </button>
                )}
              </div>
            </div>
            {lastVisit && apps.some((app) => app.name === lastVisit.name) && (
              <a
                className="last-visit"
                href={appHref(apps.find((app) => app.name === lastVisit.name)!, normalizeOsHint(lastVisit.os || "") || "all")}
                onClick={onBeforeOpenApp}
              >
                <Clock size={13} aria-hidden="true" />
                <span className="last-visit__label">{t.lastVisited}</span> <b>{lastVisit.name}</b>
                <ArrowRight size={13} aria-hidden="true" className="last-visit__go" />
              </a>
            )}
            <div className="results-count" role="status" aria-live="polite" aria-atomic="true">
              <span>
                <b key={results.length} className="count-bump">{num(results.length, lang)}</b> {lang === "en" && results.length === 1 ? "app found" : t.foundPrefix}
                <small className="results-total">
                  {` ${t.ofTotal} ${num(apps.length, lang)}`}
                </small>
              </span>
              {active && (
                <button type="button" onClick={clear}>
                  {t.clearFilters} <X size={13} />
                </button>
              )}
            </div>
          </div>

          {hasFilterChips && (
            <div className="active-filters" role="group" aria-label={t.activeFilters}>
              {os !== "all" && (
                <button type="button" style={{ animationDelay: "0ms" }} aria-label={t.removeFilter(osName(lang, os))} onClick={() => setOs("all")}>
                  {t.fOs} {osName(lang, os)} <X size={12} aria-hidden="true" />
                </button>
              )}
              {cat !== "all" && (
                <button type="button" style={{ animationDelay: "50ms" }} aria-label={t.removeFilter(catName(lang, cat))} onClick={() => setCat("all")}>
                  {t.fCat} {catName(lang, cat)} <X size={12} aria-hidden="true" />
                </button>
              )}
              {sourceFilter !== "all" && (
                <button type="button" style={{ animationDelay: "100ms" }} aria-label={t.removeFilter(sourceFilterLabel(sourceFilter, t))} onClick={() => setSourceFilter("all")}>
                  {t.fSource} {sourceFilterLabel(sourceFilter, t)}{" "}
                  <X size={12} aria-hidden="true" />
                </button>
              )}
                            {query.trim() && (
                <button type="button" style={{ animationDelay: "150ms" }} aria-label={t.removeFilter(query.trim())} onClick={() => setQuery("")}
>
                  {t.fQuery} «{query.trim()}» <X size={12} aria-hidden="true" />
                </button>
              )}
              {sort !== "default" && (
                <button type="button" style={{ animationDelay: "200ms" }} aria-label={t.removeFilter(sortModeLabel(sort, t))} onClick={() => setSort("default")}>
                  {t.fSort} {sortModeLabel(sort, t)} <X size={12} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {results.length ? (
            // Remounting the grid (and only the grid) on filter or sort change re-runs the card
            // stagger, so the new order settles in instead of snapping. Typing in the search box
            // keeps the key stable, so a query never replays the animation on every keystroke.
            <div className="app-grid" key={os + "|" + cat + "|" + sourceFilter + "|" + sort}>
              {results.map((app, index) => (
                <AppCard
                  key={app.name}
                  app={app}
                  index={index}
                  term={query.trim()}
                  osHint={os}
                  onBeforeOpen={onBeforeOpenApp}
                  starred={favorites.includes(app.name)}
                  onStar={onStar}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Search size={26} />
              <h3>{t.emptyTitle}</h3>
              <p>{t.emptyP}</p>
              {query.trim() && (
                <p className="empty-query" dir="auto">
                  {t.emptyFor} <strong>«{query.trim()}»</strong>
                </p>
              )}
              {relaxOptions.length > 0 && (
                <div className="empty-suggestions empty-suggestions--relax">
                  <span className="empty-suggestions-label">{t.emptyRelaxHint}</span>
                  {relaxOptions.map((option, index) => (
                    <button
                      type="button"
                      key={option.key}
                      className="empty-chip empty-chip--relax"
                      style={{ animationDelay: `${index * 45}ms` }}
                      onClick={() => {
                        if (option.key === "os") setOs("all");
                        else if (option.key === "cat") setCat("all");
                        else setSourceFilter("all");
                      }}
                    >
                      {option.label} <small>{num(option.count, lang)}</small>
                    </button>
                  ))}
                </div>
              )}
              {nearbyTerms.length > 0 && (
                <div className="empty-suggestions empty-suggestions--near">
                  <span className="empty-suggestions-label">{t.emptyNear}</span>
                  {nearbyTerms.map((term) => (
                    <button
                      type="button"
                      key={term}
                      className="empty-chip"
                      onClick={() => {
                        setOs("all");
                        setCat("all");
                        setSourceFilter("all");
                        setQuery(term);
                      }}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}
              <div className="empty-suggestions">
                {quickSearchTerms[lang].map((term) => (
                  <button
                    type="button"
                    key={term}
                    className="empty-chip"
                    onClick={() => {
                      setOs("all");
                      setCat("all");
                      setSourceFilter("all");
                      setQuery(term);
                    }}
                  >
                    {term}
                  </button>
                ))}
              </div>
              <button type="button" className="empty-reset" onClick={clear}>
                {t.emptyReset}
              </button>
            </div>
          )}
        </section>
        <Promo />
        <TeamBanner />
        <Guide />
      </main>
      <Footer />
    </>
  );
}

function Guide() {
  const { lang, t } = useL();
  return (
    <section id="guide" className="shell guide-strip">
      <div className="guide-head">
        <span className="guide-eyebrow">{t.guideEyebrow}</span>
        <h2>{t.guideTitle}</h2>
        <p>{t.guideHint}</p>
      </div>
      <div className="guide-steps">
        {t.guideSteps.map((label, index) => (
          <span key={label}>
            <b>{num(index + 1, lang)}</b> {label}
          </span>
        ))}
      </div>
      <a href={SUB_SITE} target="_blank" rel="noreferrer noopener">
        {t.guideLink} <ArrowUpRight size={15} />
      </a>
    </section>
  );
}

function TeamBanner() {
  const { t } = useL();
  return (
    <section id="team" className="shell team-banner" aria-label={t.navTeam}>
      <div className="team-copy">
        <span className="team-eyebrow">
          <span className="status-dot" /> {t.teamEyebrow}
        </span>
        <h2>
          {t.teamH1} <span>♥</span> {t.teamH2} <span>{t.teamAccent}</span>
        </h2>
        <p>{t.teamP}</p>
        <div className="team-actions">
          <a className="team-btn team-btn--primary" href={SUB_REPO} target="_blank" rel="noreferrer noopener">
            <GithubIcon className="team-btn-icon" /> {t.teamGithub} <ArrowUpRight size={14} />
          </a>
          <a className="team-btn team-btn--ghost" href={SUB_CHECKER} target="_blank" rel="noreferrer noopener">
            <ShieldCheck size={14} /> {t.teamChecker}
          </a>
          <a className="team-btn team-btn--ghost" href={MATRIX_SITE} target="_blank" rel="noreferrer noopener">
            <Globe size={14} /> {t.teamSite} <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
      <div className="team-visual">
        <picture>
          <source srcSet={`${import.meta.env.BASE_URL}team-matrix.webp`} type="image/webp" />
          <img src={`${import.meta.env.BASE_URL}team-matrix.png`} alt={t.teamImgAlt} loading="lazy" decoding="async" width={1696} height={624} />
        </picture>
        <span className="team-badge">
          <MatrixMark />
          <span>MATRIX · OPEN SOURCE · 2026</span>
        </span>
      </div>
    </section>
  );
}

function Footer() {
  const { lang, t } = useL();
  return (
    <footer className="site-footer shell">
      <div className="footer-brand">
        <MatrixMark />
        <div>
          <b>MATRIX VPN</b>
          <span>{t.footTagline}</span>
        </div>
      </div>
      <p>
        {t.footP1}{" "}
        <a href="https://huarun.win/" target="_blank" rel="noreferrer noopener">
          Huārun.win
        </a>
        {lang === "fa" ? " " : ""}
        {t.footP2}
      </p>
      <div className="footer-links">
        <a href={SUB_REPO} target="_blank" rel="noreferrer noopener" className="footer-link-main">
          {t.footRepo} <span>★</span> {t.footRepoEnd} <ArrowUpRight size={13} />
        </a>
        <a href={SUB_CHECKER} target="_blank" rel="noreferrer noopener" className="footer-link-sub">
          {t.footChecker} <ArrowUpRight size={11} />
        </a>
        <a href={MATRIX_SITE} target="_blank" rel="noreferrer noopener" className="footer-link-sub">
          {t.footMade} <span>♥</span> {t.footMadeBy} <ArrowUpRight size={11} />
        </a>
        <a href="https://matrixteam.cv/about/" target="_blank" rel="noreferrer noopener" className="footer-link-sub">
          Matrix Team | ماتریکس تیم <ArrowUpRight size={11} />
        </a>
      </div>
    </footer>
  );
}

function storesFor(app: ClientApp, os: OS) {
  return app.links
    .filter((link) => {
      if (link.platform && link.platform !== os) return false;
      if (link.kind === "play" || link.kind === "fdroid") return os === "android";
      if (link.kind === "microsoft") return os === "windows";
      if (link.kind === "appstore") {
        return link.platform ? link.platform === os : ["ios", "macos", "tvos"].includes(os) && app.os.includes(os);
      }
      return false;
    })
    .sort(
      (a, b) =>
        ["play", "appstore", "microsoft", "fdroid"].indexOf(a.kind) -
        ["play", "appstore", "microsoft", "fdroid"].indexOf(b.kind),
    );
}

function StoreButton({ link }: { link: Link }) {
  const { t } = useL();
  const isPlay = link.kind === "play";
  const title = isPlay ? t.storePlayT : link.kind === "appstore" ? t.storeAppleT : link.kind === "microsoft" ? t.storeMsT : t.storeFdT;
  const subtitle = isPlay ? t.storePlayS : link.kind === "appstore" ? t.storeAppleS : link.kind === "microsoft" ? t.storeMsS : t.storeFdS;
  return (
    <a className={`store-button store-button--${link.kind}`} href={link.url} target="_blank" rel="noreferrer noopener">
      <span className="store-brand">{isPlay ? <PlayBrand /> : <SourceGlyph kind={link.kind} />}</span>
      <span className="store-copy">
        <small>{subtitle}</small>
        <strong>{title}</strong>
      </span>
      <ArrowUpRight className="store-arrow" size={19} />
    </a>
  );
}

// Row-level copy button: for a checksum or signature file it copies the file NAME, so the user
// can compare it with the downloaded file; for every other file it copies the download URL, so
// a specific build (e.g. the arm64 APK) can be shared without opening the link.
function RowCopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useL();
  const [done, setDone] = useState(false);
  const copy = async (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDone(await copyText(value));
    window.setTimeout(() => setDone(false), 1800);
  };
  return (
    <button
      type="button"
      className={`file-copy-btn${done ? " file-copy-btn--done" : ""}`}
      onClick={copy}
      data-allow-copy
      aria-label={label}
      title={label}
    >
      {done ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      <span className="sr-only" aria-live="polite">{done ? t.checksumCopied : ""}</span>
    </button>
  );
}
function fileNameFromUrl(url: string) {
  try {
    const name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
    return name || url;
  } catch {
    return url;
  }
}
function FileRow({ file, recommended }: { file: FileAsset; recommended?: boolean }) {
  const { t } = useL();
  return (
    <div className={`file-row ${recommended ? "file-row--recommended" : ""}`}>
      <a className="file-row-anchor" href={file.url} target="_blank" rel="noreferrer noopener">
        <span className="file-type">{fileFormat(file.name)}</span>
        <span className="file-copy">
          <strong>
            {fileDescription(file.name, file.tag, t)}
            {recommended && <em className="file-rec-badge">{t.recommended}</em>}
          </strong>
          <small dir="ltr" title={file.name}>
            {shortFileName(file.name)}
          </small>
        </span>
        <span className="file-version" dir="ltr">
          {file.tag}
        </span>
        {/* Mobile-only copy of the tag: below 650px the version column is hidden and
            shortFileName strips the version, so without this the release version
            would be invisible on phones (only a title tooltip would carry it). */}
        <span className="file-version-m" dir="ltr">
          {file.tag}
        </span>
        {!isChecksumFile(file.name) && (
          <span className="file-download">
            <ArrowDownToLine size={17} aria-hidden="true" />
            <span className="sr-only">{t.fileDownload}</span>
          </span>
        )}
      </a>
      {/* The copy button stays a sibling of the row link: a <button> inside an <a> is
          invalid nesting (extra tab stop, and the click can navigate too). */}
      {isChecksumFile(file.name) ? (
        <RowCopyButton value={file.name} label={t.copyChecksum(file.name)} />
      ) : (
        <RowCopyButton value={file.url} label={t.copyFileLink} />
      )}
    </div>
  );
}

function SourceRow({ link }: { link: Link }) {
  const { lang, t } = useL();
  const title =
    link.kind === "github"
      ? link.label
        ? t.srcGithubLabel(linkLabel(link, lang))
        : t.srcGithub
      : link.kind === "site"
        ? t.srcSite
        : link.kind === "telegram"
          ? t.srcTelegram
          : link.kind === "reference"
            ? t.srcReference
            : cardSourceLabel(link.kind, t);
  return (
    <a className="source-row" href={link.url} target="_blank" rel="noreferrer noopener">
      <span className="source-row-icon">
        <SourceGlyph kind={link.kind} />
      </span>
      <span>
        {title}
        <small>
          {link.kind === "github"
            ? t.srcGithubSub
            : link.kind === "telegram"
              ? t.srcTelegramSub
              : link.kind === "reference"
                ? t.srcReferenceSub
                : t.srcOpen}
        </small>
      </span>
      <ArrowUpRight size={16} />
    </a>
  );
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function Detail({
  app,
  initialOs = "",
  onBack,
  onToast,
  starred,
  starRank,
  starCount,
  onMoveStar,
  onStar,
  favorites,
  onVisit,
}: {
  app: ClientApp;
  initialOs?: string;
  onBack: () => void;
  onToast: (msg: string, icon?: "check" | "lock") => void;
  starred: boolean;
  starRank: number;
  starCount: number;
  onMoveStar: (direction: -1 | 1) => void;
  onStar: (name: string) => void;
  favorites: string[];
  onVisit: (name: string, os: OS) => void;
}) {
  const { lang, t } = useL();
  // The tabs actually rendered: a merged app (openwrt + router) shows a single OpenWrt tab.
  const osList = osOrder.filter((os) => app.os.includes(os) && !(os === "router" && app.os.includes("openwrt")));
  const pickOs = () => pickDetailOs(osList, initialOs, visitorOs, app.os);
  const [selectedOs, setSelectedOs] = useState<OS>(pickOs);
  const [copied, setCopied] = useState(false);
  // Which way the last star move went, so the new rank can slide in from that side.
  const [starMove, setStarMove] = useState<-1 | 0 | 1>(0);
  const tabsRef = useRef<HTMLDivElement>(null);
  const syncTabFade = (strip: HTMLElement) => {
    const max = strip.scrollWidth - strip.clientWidth;
    // In RTL, Chrome and Firefox report a negative scrollLeft (0 at the start edge, -max at the
    // end); Safari keeps it positive. Measure the distance from the start edge in pixels, so the
    // fades work in both directions and with both conventions (before this, in the Persian/RTL
    // page the start-edge fade never appeared and the end-edge fade never went away).
    const rtl = getComputedStyle(strip).direction === "rtl";
    const scrolled = rtl ? Math.abs(strip.scrollLeft) : strip.scrollLeft;
    const edges = tabFadeEdges(max, scrolled);
    // The width lives in CSS (--fade-size), so a phone breakpoint can make the fade smaller.
    strip.style.setProperty("--fade-start", edges.start ? "var(--fade-size)" : "0px");
    strip.style.setProperty("--fade-end", edges.end ? "var(--fade-size)" : "0px");
  };
  useEffect(() => {
    setSelectedOs(pickOs);
    setCopied(false);
    setFileQuery("");
  }, [app]);
  // Remember the tab the visitor is actually looking at, so the catalog's last-visit pill can
  // reopen the same OS tab (it used to drop the tab and open the visitor's own OS).
  useEffect(() => {
    if (osList.includes(selectedOs)) onVisit(app.name, selectedOs);
  }, [selectedOs, app]);
  // Keep the address bar on the shared tab, so reopening the link (or a bookmark) lands on this
  // OS again. replaceState fires no hashchange, so the page does not remount and does not jump.
  useEffect(() => {
    const hash = `#/apps/${slugify(app.name)}?os=${selectedOs}`;
    // Compare the hash, not window.location.href: href is an absolute URL (origin included) and
    // the target is relative, so the two can never be equal and the guard would never skip.
    if (window.location.hash !== hash) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    }
  }, [selectedOs, app]);
  // On phones the OS tabs scroll sideways. Bring the selected tab into view so the user sees it,
  // then update the edge fade: each side fades only when something is hidden there. Re-running on
  // a language switch is needed: flipping fa/en flips the strip from RTL to LTR (and back), the
  // mask direction changes but the stored --fade-start/--fade-end values were computed for the
  // old direction, so a scrolled strip would fade the wrong edge until the next scroll or tab
  // change. The re-run also re-checks the selected tab after labels re-lay out.
  useEffect(() => {
    const strip = tabsRef.current;
    const tab = strip?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!strip || !tab) return;
    if (strip.scrollWidth > strip.clientWidth + 1) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
    syncTabFade(strip);
  }, [selectedOs, app, lang]);
  // The edge fade depends on the strip width, not only on the selected tab. Recompute it when
  // the strip is resized (window resize, phone rotation, font load); before this, opening an app
  // on a wide screen and narrowing the window left an overflowing strip with no fade at all.
  useEffect(() => {
    const strip = tabsRef.current;
    if (!strip) return;
    const sync = () => syncTabFade(strip);
    sync();
    window.addEventListener("resize", sync);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    observer?.observe(strip);
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) sync();
    }).catch(() => {});
    return () => {
      alive = false;
      window.removeEventListener("resize", sync);
      observer?.disconnect();
    };
  }, [app, lang]);

  const appReleases = releases[app.name] || [];
  const countPathsForOs = (targetOs: OS) => {
    const plat = targetOs === "router" && app.os.includes("openwrt") ? "openwrt" : targetOs;
    const relCount = appReleases.reduce((sum, rel) => sum + rel.assets.filter((f) => f.platform === plat).length, 0);
    const storeCount = storesFor(app, targetOs).length;
    const dirCount = app.links.filter((l) => l.kind === "direct" && l.platform === targetOs).length;
    return relCount + storeCount + dirCount;
  };

  const platform = selectedOs;
  const files: FileAsset[] = appReleases.flatMap((release) =>
    release.assets.filter((file) => file.platform === platform).map((file) => ({ ...file, tag: release.tag })),
  );
  // A short search inside the download panel of this app: it narrows the files of the selected OS.
  const [fileQuery, setFileQuery] = useState("");
  // The file filter belongs to the OS tab it was typed in. Clearing it on tab switch stops a
  // stale query from filtering (or emptying) the new tab's list while its search box may not
  // even be rendered there (tabs with two or fewer options hide the box). The one exception is
  // the empty-state button that jumps to another tab with matches: it carries the same query.
  const keepQueryRef = useRef<string | null>(null);
  // After a jump to another tab or a clear, move focus to the file search box (or the active
  // tab when the box is hidden) and flash its frame, so keyboard and screen-reader users do not
  // land on <body> when the panel they were on remounts.
  const wantSearchFocus = useRef(false);
  const pulseFileSearch = (os: OS) => {
    const box = document.querySelector<HTMLElement>(".download-search");
    const input = box?.querySelector<HTMLInputElement>("input");
    if (box && input) {
      input.focus({ preventScroll: true });
      box.classList.remove("download-search--pulse");
      void box.offsetWidth;
      box.classList.add("download-search--pulse");
      window.setTimeout(() => box.classList.remove("download-search--pulse"), 650);
    } else {
      document.getElementById(`os-tab-${os}`)?.focus();
    }
  };
  const clearFileSearch = () => {
    wantSearchFocus.current = true;
    setFileQuery("");
  };
  useEffect(() => {
    if (!wantSearchFocus.current) return;
    wantSearchFocus.current = false;
    pulseFileSearch(selectedOs);
  }, [selectedOs, fileQuery]);
  useEffect(() => {
    if (keepQueryRef.current !== null) {
      setFileQuery(keepQueryRef.current);
      keepQueryRef.current = null;
      return;
    }
    setFileQuery("");
  }, [selectedOs]);
  const fileTerm = normalize(fileQuery.trim());
  // The query matches the name, the release version column, a link label, the format and the
  // short description. The release tag is included too, so a version the row shows is searchable.
  const matchesFile = (name: string, label = "", tag = "") => fileMatchesQuery(name, tag, label, fileQuery, t);
  // The recommended row goes first in its tab; the rest of the rows keep the release order.
  const orderedFiles = recommendedFirst(files, selectedOs);
  const visibleFiles = orderedFiles.filter((file) => matchesFile(file.name, "", file.tag));
  // When the filter hides every row in this tab, look for the same term in the other OS tabs.
  const otherTabs = fileTerm
    ? otherTabMatches(
        osList.map((os) => ({
          os,
          files: [
            ...appReleases.flatMap((release) =>
              release.assets.filter((file) => file.platform === os).map((file) => ({ name: file.name, tag: release.tag })),
            ),
            ...app.links
              .filter((link) => link.kind === "direct" && link.platform === os)
              .map((link) => ({ name: link.url, label: linkLabel(link, lang) })),
          ],
        })),
        selectedOs,
        fileQuery,
        t,
      )
    : [];
  const stores = storesFor(app, selectedOs);
  const directLinks = app.links.filter((link) => link.kind === "direct" && link.platform === platform);
  const visibleDirectLinks = directLinks.filter((link) => matchesFile(link.url, linkLabel(link, lang)));
  const specificGithub = app.links.filter((link) => link.kind === "github" && link.platform === platform);
  const githubLinks = specificGithub.length ? specificGithub : app.links.filter((link) => link.kind === "github" && !link.platform);
  const sources = app.links.filter((link) => ["github", "site", "telegram", "reference"].includes(link.kind));
  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    // Tabs read along the text direction: in LTR, ArrowRight moves to the next tab.
    const forward = document.documentElement.dir === "ltr" ? "ArrowRight" : "ArrowLeft";
    const backward = document.documentElement.dir === "ltr" ? "ArrowLeft" : "ArrowRight";
    let next = index;
    if (event.key === forward) next = (index + 1) % osList.length;
    else if (event.key === backward) next = (index - 1 + osList.length) % osList.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = osList.length - 1;
    else return;
    event.preventDefault();
    setSelectedOs(osList[next]);
    document.getElementById(`os-tab-${osList[next]}`)?.focus();
  };
  const relatedApps = useMemo(() => {
    return apps
      .filter((other) => other.name !== app.name)
      .map((other) => {
        const sharedOs = other.os.filter((o) => app.os.includes(o)).length;
        const sameCat = other.cat === app.cat ? 2 : 0;
        const hasStore = other.links.some((l) => l.kind === "play" || l.kind === "appstore") ? 1 : 0;
        return { other, score: sameCat + sharedOs + hasStore };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.other);
  }, [app]);

  const onCopy = async () => {
    const ok = await copyText(window.location.href);
    if (ok) {
      setCopied(true);
      onToast(t.toastCopied, "check");
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      // A denied clipboard (or a non-secure context) used to fail silently: say what happened.
      onToast(t.toastCopyFail, "lock");
    }
  };

  return (
    <>
      <main id="main-content" tabIndex={-1} className="shell detail-page">
        <div className="detail-topbar">
          <nav className="breadcrumb" aria-label={t.bcAria}>
            <a href="#/">{t.bcHome}</a>
            <ChevronLeft size={14} className="dir-flip" />
            <a href="#/">{t.bcApps}</a>
            <ChevronLeft size={14} className="dir-flip" />
            <span dir="ltr">{app.name}</span>
          </nav>
          <button type="button" onClick={onBack} className="back-link">
            <ArrowLeft size={15} className="dir-flip" /> {t.backAll}
          </button>
        </div>

        <section className="detail-hero">
          <div className="detail-main-heading">
            <AppIcon app={app} size="large" />
            <div className="detail-title">
              <div className="detail-title-line">
                <h1 dir="ltr">{app.name}</h1>
                <span>{catName(lang, app.cat)}</span>
              </div>
              <p>
                {lang === "fa" ? (
                  <>
                    {app.fa}
                    {app.alias && (
                      <>
                        {" · "}
                        <span dir="ltr">{app.alias}</span>
                      </>
                    )}
                  </>
                ) : (
                  appSubtitle(app, lang)
                )}
              </p>
              <div className="detail-meta">
                <span>
                  <ShieldCheck size={14} /> {lang === "fa" ? app.price : app.priceEn}
                </span>
                <span>
                  <Layers3 size={14} /> {t.core} <b dir="ltr">{lang === "fa" ? app.core : app.coreEn}</b>
                </span>
                {latestRelease(app.name) ? (
                  <span title={t.releaseDateTitle}>
                    <Clock size={14} /> {t.updated} <b>{agoLabel(latestRelease(app.name)!.date, lang)}</b>
                  </span>
                ) : (
                  <span className="detail-no-date" title={t.noDateWhy}>
                    <Clock size={14} /> {t.noDate}
                  </span>
                )}
              </div>
              {starred && (
                <div className="star-order" role="group" aria-label={t.starOrderAria}>
                  <Star size={13} aria-hidden="true" />
                  <span
                    key={starMove === 0 ? "rank" : `${starRank}-${starMove}`}
                    className={starMove === 0 ? "star-order-rank" : `star-order-rank star-order-rank--${starMove < 0 ? "up" : "down"}`}
                  >
                    {t.starOrder(starRank + 1, starCount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStarMove(-1);
                      onMoveStar(-1);
                    }}
                    disabled={starRank <= 0}
                    aria-label={t.moveStarUp}
                    title={t.moveStarUp}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStarMove(1);
                      onMoveStar(1);
                    }}
                    disabled={starRank >= starCount - 1}
                    aria-label={t.moveStarDown}
                    title={t.moveStarDown}
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>
              )}
            </div>
          </div>
          {(lang === "fa" ? app.desc : app.descEn) && (
            <p className="detail-description">{lang === "fa" ? app.desc : app.descEn}</p>
          )}
          <div className="detail-hero-bottom">
            <div className="detail-platforms">
              {osList.map((os) => {
                const Icon = OsIcon[os];
                return (
                  <span key={os}>
                    <Icon />
                    <span dir="ltr">{compactOs[os]}</span>
                  </span>
                );
              })}
            </div>
            <div className="detail-hero-actions">
              {/* The detail page used to be the only place with no way to star an app: users
                  had to go back to the list to star a client they were reading about. */}
              <button
                className={starred ? "star-toggle star-toggle--on" : "star-toggle"}
                type="button"
                aria-pressed={starred}
                aria-label={starred ? t.unstarApp(app.name) : t.starApp(app.name)}
                title={starred ? t.unstarApp(app.name) : t.starApp(app.name)}
                onClick={() => onStar(app.name)}
              >
                <Star size={15} aria-hidden="true" fill={starred ? "currentColor" : "none"} />
                {starred ? t.unstarApp(app.name) : t.starApp(app.name)}
              </button>
              <button className={`copy-link${copied ? " copy-link--done" : ""}`} type="button" onClick={onCopy} data-allow-copy>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? t.copied : t.copyLink}
              </button>
            </div>
          </div>
        </section>

        <div className="detail-layout">
          <div className="detail-content">
            <section className="download-panel" id="downloads">
              <div className="panel-heading">
                <div>
                  <span className="section-kicker">
                    <span /> {t.dlKicker}
                  </span>
                  <h2>{t.dlTitle}</h2>
                  <p>{t.dlSub}</p>
                </div>
                <span className="download-heading-icon">
                  <ArrowDownToLine size={21} />
                </span>
              </div>
              <div className="detail-tabs" role="tablist" aria-label={t.dlTabsAria} ref={tabsRef} onScroll={(event) => syncTabFade(event.currentTarget)}>
                {osList.map((os, index) => {
                  const Icon = OsIcon[os];
                  const pathCount = countPathsForOs(os);
                  return (
                    <button
                      type="button"
                      key={os}
                      id={`os-tab-${os}`}
                      role="tab"
                      aria-selected={selectedOs === os}
                      aria-controls="os-panel"
                      tabIndex={selectedOs === os ? 0 : -1}
                      className={selectedOs === os ? "active" : ""}
                      onClick={() => setSelectedOs(os)}
                      onKeyDown={(event) => onTabKeyDown(event, index)}
                    >
                      <Icon />
                      <span dir="ltr">{compactOs[os]}</span>
                      {pathCount > 0 && <small className="tab-count">{num(pathCount, lang)}</small>}
                    </button>
                  );
                })}
              </div>
              <div
                key={selectedOs}
                id="os-panel"
                className="download-content download-content--swap"
                role="tabpanel"
                aria-labelledby={`os-tab-${selectedOs}`}
                tabIndex={0}
              >
                <div className="download-platform-title">
                  <div>
                    <span className="green-dot" />
                    <h3>{t.dlFor} {osName(lang, selectedOs)}</h3>
                  </div>
                  <span>
                    {/* Count the rows actually shown below: a file filter keeps the store buttons visible, so
                        counting only the filtered files made the counter disagree with the list. */}
                    {t.paths(stores.length + visibleFiles.length + visibleDirectLinks.length)}
                  </span>
                </div>
                {showFileSearch(files.length, directLinks.length, fileQuery) && (
                  <div className="download-search">
                    <Search size={15} aria-hidden="true" />
                    <input
                      type="search"
                      value={fileQuery}
                      onChange={(event) => setFileQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key !== "Escape") return;
                        if (fileQuery) {
                          // First press clears; don't let the app-level "back" fire on the same
                          // press. With an empty search the event bubbles and Escape goes back.
                          event.stopPropagation();
                          clearFileSearch();
                        }
                      }}
                      placeholder={t.downloadSearchPlaceholder}
                      aria-label={t.downloadSearchPlaceholder}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {fileQuery && (
                      <button type="button" onClick={clearFileSearch} aria-label={t.clearSearch}>
                        <X size={14} />
                      </button>
                    )}
                  </div>
                )}
                {stores.length > 0 && (
                  <>
                    <div className="download-label">{t.storesLabel}</div>
                    <div className="store-list">
                      {stores.map((link) => (
                        <StoreButton key={link.url} link={link} />
                      ))}
                    </div>
                    {selectedOs !== "android" && stores.some((store) => store.kind === "appstore") && (
                      <p className="small-hint">
                        {t.appleHint}
                      </p>
                    )}
                  </>
                )}
                {(files.length > 0 || directLinks.length > 0) && (
                  <>
                    <div className="download-label download-label--files">
                      <span>{t.filesLabel}</span>
                      {/* While the file search is active, say how many rows it kept, so the
                          label matches the shortened list below it. The counter re-mounts on
                          each change, so its small drop-in animation plays on every keystroke. */}
                      <span
                        key={fileTerm ? `${visibleFiles.length + visibleDirectLinks.length}/${files.length + directLinks.length}` : "all"}
                        className={fileTerm ? "files-count files-count--tick" : "files-count"}
                      >
                        {fileTerm
                          ? t.filesShown(visibleFiles.length + visibleDirectLinks.length, files.length + directLinks.length)
                          : files.length
                            ? t.filesFromGithub
                            : t.filesFromSource}
                      </span>
                    </div>
                    <div key={fileTerm ? `filter:${fileTerm}` : "all"} className={`file-list${fileTerm ? " file-list--live" : ""}`}>
                      {/* Direct downloads get the same treatment as release files: the anchor
                          wraps the row, the copy button stays a sibling (a <button> inside an <a>
                          is invalid nesting), and the long file name is shortened when it carries
                          an app-name and version segment. */}
                      {visibleDirectLinks.map((link) => (
                        <div className="file-row" key={link.url}>
                          <a className="file-row-anchor" href={link.url} target="_blank" rel="noreferrer noopener">
                            <span className="file-type">{fileFormat(link.url)}</span>
                            <span className="file-copy">
                              <strong>{linkLabel(link, lang) || t.directDl}</strong>
                              <small dir="ltr" title={link.url}>{shortFileName(fileNameFromUrl(link.url))}</small>
                            </span>
                            <span className="file-download">
                              <ArrowDownToLine size={17} aria-hidden="true" />
                              <span className="sr-only">{t.fileDownload}</span>
                            </span>
                          </a>
                          <RowCopyButton value={link.url} label={t.copyFileLink} />
                        </div>
                      ))}
                      {visibleFiles.map((file) => (
                        <FileRow
                          key={file.url}
                          file={file}
                          recommended={isRecommendedFile(file.name, selectedOs, files)}
                        />
                      ))}
                    </div>
                    {fileTerm && visibleFiles.length + visibleDirectLinks.length === 0 && (
                      <div className="download-search-empty">
                        <CircleHelp size={18} aria-hidden="true" />
                        <span>{t.downloadSearchEmpty(fileQuery.trim())}</span>
                        <button type="button" onClick={clearFileSearch}>
                          {t.clearSearch}
                        </button>
                        {otherTabs.length > 0 && (
                          <div className="download-search-jumps">
                            {otherTabs.map((item, index) => (
                              <button
                                type="button"
                                key={item.os}
                                className="download-search-jump"
                                style={{ animationDelay: `${index * 55}ms` }}
                                onClick={() => {
                                  keepQueryRef.current = fileQuery;
                                  wantSearchFocus.current = true;
                                  setSelectedOs(item.os);
                                }}
                              >
                                {t.fileJumpToTab(osName(lang, item.os), item.count)}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {files.length > 0 && (
                      <p className="pinned-note">
                        <BadgeInfo size={15} /> {t.pinnedNote}
                      </p>
                    )}
                  </>
                )}
                {stores.length === 0 && files.length === 0 && directLinks.length === 0 && (
                  <div className="no-download">
                    <CircleHelp size={21} />
                    <div>
                      <strong>{t.noDlTitle}</strong>
                      <p>{t.noDlP}</p>
                    </div>
                  </div>
                )}
                {githubLinks.length > 0 && (
                  <div className="github-download-links">
                    {githubLinks.map((link) => (
                      <a key={link.url} href={link.url} target="_blank" rel="noreferrer noopener">
                        <GithubIcon />
                        {link.url.endsWith("/releases") ? t.ghAllReleases : t.ghOpenProject}
                        <ArrowUpRight size={15} />
                      </a>
                    ))}
                  </div>
                )}
                {selectedOs === "android" && !stores.some((store) => store.kind === "play") && (
                  <p className="availability-note">
                    <BadgeInfo size={15} /> {t.androidNote}
                  </p>
                )}
                {/* Same rule as the Android note above: the tip is only shown when the tab
                    actually renders an App Store button. The previous check used the first
                    store link of any kind (even a Play Store link of another OS), so the note
                    could appear on tabs with no store button at all. */}
                {selectedOs === "ios" && stores.some((store) => store.kind === "appstore") && (
                  <p className="availability-note">
                    <BadgeInfo size={15} /> {t.iosNote}
                  </p>
                )}
              </div>
            </section>
            <section className="install-guide" aria-labelledby="install-title">
              <div className="tips-title">
                <ListChecks size={19} />
                <h2 id="install-title">{t.installTitle}</h2>
              </div>
              <ol>
                {t.installSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="install-os-hint">
                <BadgeInfo size={15} aria-hidden="true" /> {t.installOsHints[selectedOs]}
              </p>
            </section>
            <section className="tips-panel">
              <div className="tips-title">
                <CircleHelp size={19} />
                <h2>{t.tipsTitle}</h2>
              </div>
              <details>
                <summary>
                  {t.tip1Q} <ChevronDown size={16} />
                </summary>
                <p>{t.tip1A}</p>
              </details>
              <details>
                <summary>
                  {t.tip2Q} <ChevronDown size={16} />
                </summary>
                <p>{t.tip2A}</p>
              </details>
              <details>
                <summary>
                  {t.tip3Q} <ChevronDown size={16} />
                </summary>
                <p>{t.tip3A}</p>
              </details>
            </section>
          </div>
          <aside className="detail-sidebar">
            <div className="info-panel">
              <h2>{t.aboutTitle}</h2>
              <div>
                <span>{t.rowCat}</span>
                <b>{catName(lang, app.cat)}</b>
              </div>
              <div>
                <span>{t.rowCore}</span>
                <b dir="ltr">{lang === "fa" ? app.core : app.coreEn}</b>
              </div>
              <div>
                <span>{t.rowPrice}</span>
                <b>{lang === "fa" ? app.price : app.priceEn}</b>
              </div>
              <div>
                <span>{t.rowPlatforms}</span>
                <b>{t.items(osList.length)}</b>
              </div>
              <p>
                <ShieldCheck size={16} /> {t.infoNote}
              </p>
            </div>
            {sources.length > 0 && (
              <div className="sources-panel">
                <div className="sidebar-title">
                  <h2>{t.sourcesTitle}</h2>
                  <ExternalLink size={15} />
                </div>
                {sources.map((link) => (
                  <SourceRow key={link.url} link={link} />
                ))}
              </div>
            )}
            <Promo compact />
            <div className="safety-note">
              <ShieldCheck size={19} />
              <p>{t.safetyNote}</p>
            </div>
          </aside>
        </div>

        {relatedApps.length > 0 && (
          <section className="related-section" aria-label={t.relatedAria}>
            <div className="related-heading">
              <div>
                <span className="section-kicker">
                  <span /> {t.relatedKicker}
                </span>
                <h2>{t.relatedTitle}</h2>
              </div>
              <button type="button" onClick={onBack} className="related-all">
                {t.relatedAll} <ArrowLeft size={14} className="dir-flip" />
              </button>
            </div>
            <div className="app-grid">
              {relatedApps.map((item, index) => (
                <AppCard
                  key={item.name}
                  app={item}
                  index={index}
                  starred={favorites.includes(item.name)}
                  onStar={onStar}
                />
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem("matrix-vpn-lang") === "en" ? "en" : "fa";
    } catch {
      return "fa";
    }
  });
  const t = dict[lang];
  const langRef = useRef(lang);
  langRef.current = lang;
  const [hash, setHash] = useState(() => window.location.hash);
  const [transitionKey, setTransitionKey] = useState(0);
  const [filters, setFilters] = useState<CatalogFilters>(defaultFilters);
  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);
  // The fixed back pill appears after a short scroll: at the top of the detail page it would
  // cover the OS tabs strip on phones, and the back link in the hero is visible anyway.
  const [navOn, setNavOn] = useState(false);
  const [toast, setToast] = useState<{ msg: string; icon: "check" | "lock" } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const lastProtectToast = useRef(0);
  const savedScrollY = useRef<number | null>(null);
  const [section, setSection] = useState<"guide" | "team" | null>(null);
  // Starred apps keep the order they were starred in, so a user can sort them on the detail page.
  const [favorites, setFavorites] = useState<string[]>(readFavorites);
  const [lastVisit, setLastVisit] = useState<LastVisit | null>(readLastVisit);
  const showToast = (msg: string, icon: "check" | "lock" = "check") => {
    setToast({ msg, icon });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };
  const toggleFavorite = (name: string) => {
    const wasStarred = favorites.includes(name);
    setFavorites((list) => {
      const next = list.includes(name) ? list.filter((item) => item !== name) : [...list, name];
      writeFavorites(next);
      return next;
    });
    // A star click only changes a small icon, so say what happened in the live toast region.
    showToast(wasStarred ? t.toastUnstarred(name) : t.toastStarred(name), "check");
  };
  const moveFavorite = (name: string, direction: -1 | 1) =>
    setFavorites((list) => {
      const index = list.indexOf(name);
      const target = index + direction;
      if (index === -1 || target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      writeFavorites(next);
      return next;
    });
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  useEffect(() => {
    const onHash = () => {
      // An empty hash is the home page too: browser Back can return there.
      const nextHash = window.location.hash || "#/";
      if (!nextHash.startsWith("#/")) return;
      setHash(nextHash);
      setTransitionKey((k) => k + 1);
      if (nextHash.startsWith("#/apps/") || savedScrollY.current === null) {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
      // Going back to the list with a saved position: the layout effect below restores it after render.
      if (nextHash.startsWith("#/apps/")) {
        // Move focus to the new page so keyboard and screen-reader users start at its top.
        window.requestAnimationFrame(() => document.getElementById("main-content")?.focus({ preventScroll: true }));
      } else {
        // Returning from an app page drops focus onto <body>; move it back to the top of the
        // list so a keyboard user doesn't have to tab through the whole page again. This holds
        // even without a saved scroll position (the detail page was reached by deep link).
        window.requestAnimationFrame(() => document.getElementById("main-content")?.focus({ preventScroll: true }));
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Put the list scroll position back after the home page has rendered. A keyboard that was open on
  // the detail page can shrink the viewport first, so clamp the value to the page height.
  useLayoutEffect(() => {
    if (hash.startsWith("#/apps/") || savedScrollY.current === null) return;
    const restoreY = savedScrollY.current;
    savedScrollY.current = null;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: Math.min(restoreY, Math.max(0, max)), behavior: "instant" as ScrollBehavior });
  }, [hash, transitionKey]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      setShowTop(y > 480);
      setNavOn(y > 240);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Global shortcuts: Ctrl/⌘+K and / open the catalog search (also from an app page, where the
  // catalog is not mounted and the shortcut used to do nothing), Alt+L switches the language,
  // Alt+H goes to the top, Alt+S opens the starred apps. event.code is layout independent, so a
  // Persian keyboard layout works too.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.altKey && !event.ctrlKey && !event.metaKey) {
        // The catalog's own Escape handler is gone here (Home is unmounted), so on an app or
        // not-found page Escape means "back". The file search consumes its own Escape while it
        // still has text, so only an empty search (or any other focus) triggers the return.
        if (window.location.hash.startsWith("#/apps/")) {
          // The keydown target can be document/window when nothing focusable is active.
          const keyTarget = event.target;
          const node =
            keyTarget instanceof Element
              ? keyTarget.closest("input, textarea, select, [contenteditable='true']")
              : null;
          if (!node || node.matches(".download-search input")) {
            event.preventDefault();
            window.location.hash = "#/";
          }
        }
        return;
      }
      const keyTarget = event.target;
      const typing = keyTarget instanceof Element && Boolean(keyTarget.closest("input, textarea, select, [contenteditable='true']"));
      const searchShortcut =
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") ||
        (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey);
      if (searchShortcut && !typing && window.location.hash.startsWith("#/apps/")) {
        // The search box lives on the catalog page: return there, then scroll to it and focus it.
        event.preventDefault();
        window.location.hash = "#/";
        window.setTimeout(() => {
          document.getElementById("catalog")?.scrollIntoView({ behavior: scrollFx() });
          focusSearchBox();
        }, 140);
        return;
      }
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      // Some input sources (virtual keyboards, remote sessions, automation) report the key
      // without a layout-independent code. Fall back to key so the shortcuts still work there.
      const code = event.code || (event.key.length === 1 ? `Key${event.key.toUpperCase()}` : event.key);
      if (code === "KeyL") {
        event.preventDefault();
        setLang((l) => (l === "fa" ? "en" : "fa"));
      } else if (code === "KeyH") {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: scrollFx() });
      } else if (code === "KeyS") {
        event.preventDefault();
        const onDetailPage = window.location.hash.startsWith("#/apps/");
        setFilters((f) => ({ ...f, sourceFilter: f.sourceFilter === "favorites" ? "all" : "favorites" }));
        if (onDetailPage) {
          // The catalog lives on the list page: going straight to it would scroll nowhere, so
          // the shortcut returns to the list first and then lands on the results.
          window.location.hash = "#/";
        }
        window.setTimeout(
          () => document.getElementById("catalog")?.scrollIntoView({ behavior: scrollFx() }),
          onDetailPage ? 120 : 0,
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Refined copy/context protection
  useEffect(() => {
    const notifyProtected = () => {
      const now = Date.now();
      if (now - lastProtectToast.current > 4000) {
        lastProtectToast.current = now;
        showToast(dict[langRef.current].toastProtected, "lock");
      }
    };
    // Help and UI text is free to copy; app details, filters and download data stay protected.
    // select is exempt too: it is a form control, and blocking its context menu also broke the
    // touch long-press that opens the option list. The right-click guard uses the same list, so
    // a help panel that allows copy also keeps its browser context menu ("Copy" there).
    const prevent = (e: Event) => {
      const target = e.target;
      if (target instanceof Element && target.closest(FREE_COPY_SELECTOR)) return;
      e.preventDefault();
      notifyProtected();
    };
    const onContext = (e: MouseEvent) => {
      const target = e.target;
      if (target instanceof Element && target.closest(CONTEXT_ALLOW_SELECTOR)) return;
      e.preventDefault();
    };
    const onDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === "IMG") e.preventDefault();
    };
    document.addEventListener("copy", prevent);
    document.addEventListener("cut", prevent);
    document.addEventListener("contextmenu", onContext);
    document.addEventListener("dragstart", onDragStart);
    return () => {
      document.removeEventListener("copy", prevent);
      document.removeEventListener("cut", prevent);
      document.removeEventListener("contextmenu", onContext);
      document.removeEventListener("dragstart", onDragStart);
    };
  }, []);

  // Normalize the slug (lowercase, dashes): a hand-typed or bookmarked URL like #/apps/Orbot
  // must resolve the same way as the link we generate, not land on "not found".
  // A shared or hand-typed URL can carry a query or a second fragment inside the hash
  // (#/apps/v2rayng?x=1): that part is not the slug, so cut it off before normalizing.
  const slug = hash.startsWith("#/apps/")
    ? slugify(decodeSlug(hash.slice("#/apps/".length).split(/[?#]/)[0]))
    : "";
  const selectedApp = slug ? apps.find((app) => slugify(app.name) === slug) : undefined;
  // The query part can carry the OS tab of a shared detail link (#/apps/hiddify?os=ios):
  // hand it to the detail page, which validates it against the app's own platforms.
  let hashOs = "";
  if (selectedApp) {
    const query = hash.slice("#/apps/".length).split(/[?#]/)[1] || "";
    try {
      hashOs = normalizeOsHint(new URLSearchParams(query).get("os") || "");
    } catch {
      /* unreadable query */
    }
  }
  // A typo slug like #/apps/hidify is one letter off from hiddify: point the visitor to the
  // closest real apps instead of leaving them on a dead end.
  const nearApps = useMemo(() => {
    if (!slug) return [];
    return apps
      .map((app) => ({ app, s: slugify(app.name) }))
      .filter((item) => item.s !== slug && item.s.length >= 4 && editDistance(slug, item.s) <= 2)
      .sort((a, b) => editDistance(slug, a.s) - editDistance(slug, b.s) || a.s.length - b.s.length)
      .slice(0, 3)
      .map((item) => item.app);
  }, [slug]);

  // The detail page reports the app and the OS tab the visitor is viewing; the home last-visit
  // pill then reopens that same tab. This replaces the old app-only effect, which dropped the tab.
  const rememberVisit = (name: string, os: OS) => {
    const value: LastVisit = { name, at: Date.now(), os };
    setLastVisit(value);
    writeLastVisit(value);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    try {
      localStorage.setItem("matrix-vpn-lang", lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang]);

  useEffect(() => {
    const description = selectedApp
      ? t.metaDescApp(selectedApp.name, lang === "fa" ? selectedApp.desc : selectedApp.descEn)
      : t.metaDesc;
    // An unknown slug renders the "not found" page; the tab title must match it,
    // not the home title, or a bookmarked dead link looks like the whole directory.
    document.title = selectedApp
      ? t.titleApp(selectedApp.name)
      : slug
        ? t.titleNotFound
        : t.titleHome;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
    const pageUrl = selectedApp ? appShareUrl(selectedApp.name) : SITE_BASE;
    const og = localeTags(lang);
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", pageUrl);
    // og:url used to stay on the directory root on every app page, so a shared app link
    // previewed the home page. It now follows the app page, like the canonical link.
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", pageUrl);
    // The page language can differ from the HTML default (Persian), so swap the locale tags.
    document.querySelector('meta[property="og:locale"]')?.setAttribute("content", og.locale);
    document.querySelector('meta[property="og:locale:alternate"]')?.setAttribute("content", og.alternate);

    const ldId = "app-structured-data";
    document.getElementById(ldId)?.remove();
    if (selectedApp) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = ldId;
      script.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: selectedApp.name,
        applicationCategory: selectedApp.cat === "mobile" ? "MobileApplication" : "DesktopApplication",
        operatingSystem: selectedApp.os.map((item) => osName("en", item)).join(", "),
        description: selectedApp.descEn,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        url: appShareUrl(selectedApp.name),
      });
      document.head.appendChild(script);
    }
  }, [selectedApp, slug, t, lang]);

  const scrollTo = (id: string) => {
    if (id === "guide" || id === "team") setSection(id);
    else setSection(null);
    if (slug) {
      savedScrollY.current = null;
      window.location.hash = "#/";
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: scrollFx() }), 120);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: scrollFx() });
    }
  };

  const rememberHomeScroll = () => {
    savedScrollY.current = window.scrollY;
  };

  const onBack = () => {
    window.location.hash = "#/";
  };

  return (
    <LangCtx.Provider value={{ lang, t }}>
      <div className="app-shell" dir={lang === "fa" ? "rtl" : "ltr"}>
        <a
          href="#main-content"
          className="skip-link"
          onClick={(event) => {
            const main = document.getElementById("main-content");
            if (!main) return;
            event.preventDefault();
            main.focus({ preventScroll: true });
            main.scrollIntoView();
          }}
        >
          {t.skip}
        </a>
        {offline && (
          <div className="offline-banner" role="status" aria-live="polite">
            <BadgeInfo size={15} aria-hidden="true" />
            <span>{t.offlineMsg}</span>
          </div>
        )}
        <Header
          section={slug ? null : section}
          scrolled={scrolled}
          onCatalog={() => scrollTo("catalog")}
          onGuide={() => scrollTo("guide")}
          onTeam={() => scrollTo("team")}
          lang={lang}
          onLang={setLang}
        />
        {!slug && (
          <div key={`home-${transitionKey}`} className="page-enter">
            <Home
              filters={filters}
              setFilters={setFilters}
              onBeforeOpenApp={rememberHomeScroll}
              favorites={favorites}
              onStar={toggleFavorite}
              lastVisit={lastVisit}
            />
          </div>
        )}
        {selectedApp ? (
          <div key={`detail-${selectedApp.name}-${transitionKey}`} className="page-enter--detail">
            <Detail
              app={selectedApp}
              initialOs={hashOs}
              onBack={onBack}
              onToast={showToast}
              starred={favorites.includes(selectedApp.name)}
              starRank={favorites.indexOf(selectedApp.name)}
              starCount={favorites.length}
              onMoveStar={(direction) => moveFavorite(selectedApp.name, direction)}
              onStar={toggleFavorite}
              favorites={favorites}
              onVisit={rememberVisit}
            />
          </div>
        ) : slug ? (
          <main id="main-content" tabIndex={-1} key={`nf-${transitionKey}`} className="shell not-found page-enter">
            <Sparkles />
            <h1>{t.notFound}</h1>
            {nearApps.length > 0 && (
              <p className="nf-suggest">
                {t.notFoundNear}{" "}
                {nearApps.map((app, index) => (
                  <span key={app.name}>
                    {index > 0 && (lang === "fa" ? "، " : ", ")}
                    <a href={appHref(app)}>{app.name}</a>
                  </span>
                ))}
              </p>
            )}
            <a href="#/">{t.notFoundBack}</a>
          </main>
        ) : null}

        {slug && selectedApp && (
          <button
            type="button"
            className={navOn ? "float-nav float-nav--on" : "float-nav"}
            onClick={onBack}
            aria-label={t.floatNavAria}
            tabIndex={navOn ? 0 : -1}
          >
            <ArrowLeft size={16} className="dir-flip" />
            <span>{t.floatNav}</span>
          </button>
        )}

        {showTop && (
          <button
            type="button"
            className="scroll-top-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: scrollFx() })}
            aria-label={t.backTop}
            title={t.backTop}
          >
            <ArrowUp size={17} />
          </button>
        )}

        {/* The live region stays mounted so screen readers announce every toast, including
            the first one (a role=status element created together with its text is often
            skipped). The animated pill lives inside it. */}
        <div className="toast-region" role="status" aria-live="polite">
          {toast && (
            <div className="toast-pill" key={toast.msg}>
              {toast.icon === "check" ? <Check size={14} /> : <Lock size={14} />}
              <span>{toast.msg}</span>
            </div>
          )}
        </div>
      </div>
    </LangCtx.Provider>
  );
}
