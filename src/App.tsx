import { useEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent, type SetStateAction } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  BadgeInfo,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  CircleHelp,
  Copy,
  ExternalLink,
  FolderGit2,
  Globe,
  Layers3,
  ListFilter,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { apps, catLabel, osLabel, type App as ClientApp, type Link, type OS } from "./data";
import { AppleStoreIcon, GithubIcon, OsIcon, PlayIcon, SiteIcon, TelegramIcon } from "./icons";
import iconManifest from "./icon-manifest.json";
import releaseManifest from "./release-manifest.json";

const SUB_REPO = "https://github.com/matrixteam403-hash/v2ray-sub";
const SUB_SITE = "https://matrixteam403-hash.github.io/v2ray-sub/";
const SUB_CHECKER = "https://matrixteam.cv/v2ray-sub/sub-checker/";
const MATRIX_SITE = "https://matrixteam.cv/";
const releases = releaseManifest as Record<string, Release[]>;
const icons = iconManifest as Record<string, string>;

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

const searchAliases: Record<OS, string> = {
  android: "اندروید گوشی موبایل",
  ios: "آیفون آیپد اپل ایفون",
  windows: "ویندوز کامپیوتر پی‌سی",
  macos: "مک مک‌بوک اپل",
  linux: "لینوکس اوبونتو دبیان",
  tvos: "تلویزیون اپل تی‌وی",
  harmony: "هارمونی هواوی",
  openwrt: "اپن‌دبلیوآرتی روتر مودم",
  router: "روتر مودم",
};

const quickSearchTerms = ["v2rayNG", "Hiddify", "sing-box", "Shadowrocket", "اندروید", "آیفون", "ویندوز"];

type Release = {
  tag: string;
  releaseUrl: string;
  assets: { platform: OS; name: string; url: string }[];
};
type FileAsset = Release["assets"][number] & { tag: string };
type SourceFilter = "all" | "play" | "appstore" | "github-files";
type SortMode = "default" | "name" | "platforms" | "direct";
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

const sourceFilterLabel: Record<Exclude<SourceFilter, "all">, string> = {
  play: "Google Play",
  appstore: "App Store",
  "github-files": "فایل مستقیم گیت‌هاب",
};

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function appHref(app: ClientApp) {
  return `#/apps/${slugify(app.name)}`;
}
function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[\u064A\u0649]/g, "ی")
    .replace(/\u0643/g, "ک")
    .replace(/[\u200c\u200d\u200e\u200f\u0640]/g, "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\s+/g, " ")
    .trim();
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
function faNumber(number: number) {
  return new Intl.NumberFormat("fa-IR").format(number);
}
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
  isDetail,
  scrolled,
  onCatalog,
  onGuide,
  onTeam,
}: {
  isDetail: boolean;
  scrolled: boolean;
  onCatalog: () => void;
  onGuide: () => void;
  onTeam: () => void;
}) {
  return (
    <header className={`site-header ${scrolled ? "site-header--scrolled" : ""}`}>
      <div className="shell header-inner">
        <a className="brand" href="#/" aria-label="صفحهٔ اصلی Matrix VPN">
          <MatrixMark />
          <span className="brand-text">
            <strong>
              MATRIX <span>VPN</span>
            </strong>
            <small>CLIENT DIRECTORY</small>
          </span>
        </a>
        <nav className="desktop-nav" aria-label="ناوبری اصلی">
          <button type="button" onClick={onCatalog} className={!isDetail ? "nav-active" : ""}>
            برنامه‌ها
          </button>
          <button type="button" onClick={onGuide}>
            راهنمای شروع
          </button>
          <button type="button" onClick={onTeam}>
            تیم ماتریکس
          </button>
          <a href={SUB_CHECKER} target="_blank" rel="noreferrer noopener">
            چک‌کننده ساب <ArrowUpRight size={13} />
          </a>
        </nav>
        <nav className="mobile-nav" aria-label="ناوبری موبایل">
          <button type="button" onClick={onCatalog} aria-label="برنامه‌ها" title="برنامه‌ها">
            <Layers3 size={14} />
            <span>برنامه‌ها</span>
          </button>
          <button type="button" onClick={onGuide} aria-label="راهنمای شروع" title="راهنمای شروع">
            <BookOpen size={14} />
            <span>راهنما</span>
          </button>
        </nav>
        <a className="header-link" href={SUB_REPO} target="_blank" rel="noreferrer noopener">
          <GithubIcon className="header-github" />
          <span>کانفیگ رایگان</span>
          <ArrowUpRight size={14} className="header-arrow" />
        </a>
      </div>
    </header>
  );
}

const cardSourceLabels: Record<Link["kind"], string> = {
  play: "Google Play",
  appstore: "App Store",
  github: "GitHub",
  site: "وب‌سایت",
  telegram: "تلگرام",
  microsoft: "Microsoft Store",
  fdroid: "F-Droid",
  direct: "دانلود مستقیم",
  reference: "منبع اطلاعات",
};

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
  onBeforeOpen,
}: {
  app: ClientApp;
  index?: number;
  onBeforeOpen?: () => void;
}) {
  const sourceKinds = [...new Set(app.links.filter((link) => link.kind !== "direct").map((link) => link.kind))].slice(0, 3);
  const directReady = hasReleaseFiles(app.name);
  const visibleOs = osOrder.filter((os) => app.os.includes(os) && !(os === "router" && app.os.includes("openwrt")));
  const displayOs = visibleOs.slice(0, 4);
  const extraOs = visibleOs.slice(4);

  return (
    <a
      href={appHref(app)}
      onClick={onBeforeOpen}
      onPointerMove={onCardPointerMove}
      style={{ "--stagger": Math.min(index, 11) } as CSSProperties}
      className="app-card"
      aria-label={`جزئیات و دانلود ${app.name} (${app.fa})`}
    >
      <div className="card-top">
        <AppIcon app={app} />
        <div className="card-title">
          <strong dir="ltr">{app.name}</strong>
          <span>{app.fa}</span>
        </div>
        <span className="card-category">{catLabel[app.cat].split(" /")[0]}</span>
      </div>
      <p className="card-description">{app.desc}</p>
      <div className="card-platforms" aria-label="سیستم‌عامل‌های پشتیبانی‌شده">
        {displayOs.map((os) => {
          const Icon = OsIcon[os];
          return (
            <span className="platform-mini" key={os} title={osLabel[os]}>
              <Icon />
              <span dir="ltr">{compactOs[os]}</span>
            </span>
          );
        })}
        {extraOs.length > 0 && (
          <span
            className="platform-mini platform-mini--more"
            aria-label={`و ${faNumber(extraOs.length)} پلتفرم دیگر: ${extraOs.map((o) => osLabel[o]).join("، ")}`}
            title={extraOs.map((o) => osLabel[o]).join("، ")}
          >
            +{faNumber(extraOs.length)} دیگر
          </span>
        )}
      </div>
      <div className="card-bottom">
        <span className="card-sources">
          {sourceKinds.map((kind) => (
            <span key={kind} className={`source-dot source-dot--${kind}`} title={cardSourceLabels[kind]}>
              <SourceGlyph kind={kind} />
            </span>
          ))}
          {directReady ? (
            <span className="direct-pill">فایل مستقیم</span>
          ) : (
            <span className="source-caption">{sourceKinds.length ? "مسیرهای دانلود" : "اطلاعات برنامه"}</span>
          )}
        </span>
        <span className="card-more">
          مشاهده و دانلود <ArrowLeft size={14} />
        </span>
      </div>
    </a>
  );
}

function Promo({ compact = false }: { compact?: boolean }) {
  return (
    <aside className={`promo ${compact ? "promo--compact" : ""}`}>
      <div className="promo-decoration" aria-hidden="true">
        <FolderGit2 />
      </div>
      <div className="promo-topline">
        <span className="promo-icon">
          <GithubIcon />
        </span>
        <span dir="ltr">
          MATRIX SUB <i /> FREE CONFIGS
        </span>
      </div>
      <h2>{compact ? "دنبال کانفیگ می‌گردی؟" : "کانفیگ هم لازم داری؟"}</h2>
      <p>لینک‌های اشتراک عمومی و تست‌شده را در مخزن ماتریکس ببین و در کلاینت سازگارت وارد کن.</p>
      <div className="promo-actions">
        <a href={SUB_REPO} target="_blank" rel="noreferrer noopener">
          مشاهده مخزن کانفیگ <ArrowUpRight size={15} />
        </a>
        <a href={SUB_SITE} target="_blank" rel="noreferrer noopener" className="promo-site">
          سایت Matrix Sub
        </a>
      </div>
      <div className="promo-sub-links">
        <a className="promo-sub-link" href={SUB_CHECKER} target="_blank" rel="noreferrer noopener">
          <ShieldCheck />
          <span>
            بررسی آنلاین ساب (Sub Checker)
            <small>تست سلامت، ترافیک و اطلاعات لینک اشتراک</small>
          </span>
          <ArrowUpRight size={13} className="chev" />
        </a>
      </div>
    </aside>
  );
}

function Home({
  filters,
  setFilters,
  onBeforeOpenApp,
}: {
  filters: CatalogFilters;
  setFilters: Dispatch<SetStateAction<CatalogFilters>>;
  onBeforeOpenApp: () => void;
}) {
  const { query, os, cat, sourceFilter, sort } = filters;
  const setQuery = (val: string) => setFilters((f) => ({ ...f, query: val }));
  const setOs = (val: OS | "all") => setFilters((f) => ({ ...f, os: val }));
  const setCat = (val: ClientApp["cat"] | "all") => setFilters((f) => ({ ...f, cat: val }));
  const setSourceFilter = (val: SourceFilter) => setFilters((f) => ({ ...f, sourceFilter: val }));
  const setSort = (val: SortMode) => setFilters((f) => ({ ...f, sort: val }));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const native = event as KeyboardEvent & { isComposing?: boolean; keyCode?: number };
      if (native.isComposing || native.keyCode === 229) return;
      const target = event.target as HTMLElement | null;
      const isTyping = Boolean(target?.closest("input, textarea, select"));

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
        inputRef.current?.focus();
      } else if (event.key === "/" && !isTyping) {
        event.preventDefault();
        document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
        inputRef.current?.focus();
      } else if (event.key === "Escape" && document.activeElement === inputRef.current) {
        if (query) setFilters((f) => ({ ...f, query: "" }));
        else inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [query, setFilters]);

  const results = useMemo(() => {
    const term = normalize(query);
    const matches = apps.filter((app) => {
      if (os !== "all" && !app.os.includes(os)) return false;
      if (cat !== "all" && app.cat !== cat) return false;
      if (sourceFilter === "play" && !app.links.some((l) => l.kind === "play")) return false;
      if (sourceFilter === "appstore" && !app.links.some((l) => l.kind === "appstore")) return false;
      if (sourceFilter === "github-files" && !hasReleaseFiles(app.name)) return false;
      if (!term) return true;
      const haystack = normalize(
        [
          app.name,
          app.fa,
          app.alias || "",
          app.desc,
          app.core,
          ...app.os,
          ...app.os.map((o) => `${osLabel[o]} ${searchAliases[o]}`),
        ].join(" "),
      );
      if (haystack.replace(/ /g, "").includes(term.replace(/ /g, ""))) return true;
      const tokens = term.split(" ").filter((token) => token.length >= 3);
      return tokens.length > 0 && tokens.every((token) => haystack.includes(token));
    });
    if (sort === "name") return [...matches].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "platforms") return [...matches].sort((a, b) => b.os.length - a.os.length);
    if (sort === "direct") {
      return [...matches].sort((a, b) => Number(hasReleaseFiles(b.name)) - Number(hasReleaseFiles(a.name)));
    }
    return matches;
  }, [query, os, cat, sourceFilter, sort]);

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

  const active = os !== "all" || cat !== "all" || sourceFilter !== "all" || query !== "";
  const clear = () => setFilters(defaultFilters);

  const quickSelectOs = (targetOs: OS) => {
    setOs(targetOs);
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <main id="main-content" tabIndex={-1}>
        <section className="hero shell">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="status-dot" /> کتابخانهٔ ابزارهای اتصال{" "}
              <span className="eyebrow-en" dir="ltr">
                MATRIX DIRECTORY / 01
              </span>
            </div>
            <h1>
              اتصال از انتخابِ
              <br />
              <span>درست شروع می‌شه.</span>
            </h1>
            <p>
              کلاینت مناسب دستگاهت رو پیدا کن؛ مشخصات، سیستم‌عامل‌ها و مسیرهای دانلود از گوگل‌پلی، اپ‌استور و فایل‌های مستقیم گیت‌هاب رو یک‌جا ببین.
            </p>
            <div className="hero-stats">
              <span>
                <b>{faNumber(apps.length)}</b> برنامه و ابزار
              </span>
              <i />
              <span>
                <b>{faNumber(osOrder.length)}</b> پلتفرم
              </span>
              <i />
              <span>
                <ShieldCheck size={16} /> لینک‌های منابع پروژه
              </span>
            </div>

            <div className="hero-quick-os" aria-label="انتخاب سریع دستگاه">
              <span className="hero-quick-label">دستگاه شما:</span>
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
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <Promo />
        </section>

        <section id="catalog" className="catalog shell" aria-labelledby="catalog-title">
          <div className="section-heading">
            <div>
              <div className="section-kicker">
                <span /> مجموعه برنامه‌ها <span className="kicker-line" />
              </div>
              <h2 id="catalog-title">
                کلاینت‌ها رو کشف کن <span>✳</span>
              </h2>
              <p>روی هر برنامه بزن تا صفحهٔ اختصاصی دانلود، نسخه‌ها و راهنمای نصبش باز بشه.</p>
            </div>
            <div className="heading-counter">
              <Layers3 size={17} />
              <span>
                <b>{faNumber(apps.length)}</b> برنامه در مجموعه
              </span>
            </div>
          </div>

          <div className="search-row">
            <div className="search-box">
              <Search size={20} aria-hidden="true" />
              <label className="sr-only" htmlFor="app-search">
                جست‌وجوی برنامه
              </label>
              <input
                id="app-search"
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="اسم برنامه، هسته یا سیستم‌عامل (مثلاً v2ray، اندروید، sing-box)..."
              />
              {query ? (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="پاک کردن جست‌وجو"
                  onClick={() => setQuery("")}
                >
                  <X size={16} />
                </button>
              ) : (
                <kbd dir="ltr">{isApplePlatform ? "⌘ K" : "Ctrl K"}</kbd>
              )}
            </div>
            <label className="sort-box">
              <ListFilter size={17} />
              <span>مرتب‌سازی:</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortMode)}
                aria-label="مرتب‌سازی برنامه‌ها"
              >
                <option value="default">پیشنهادی</option>
                <option value="name">نام برنامه (A-Z)</option>
                <option value="platforms">بیشترین پلتفرم</option>
                <option value="direct">دارای فایل مستقیم</option>
              </select>
              <ChevronDown size={14} />
            </label>
          </div>

          <div className="filter-block">
            <div className="filter-label">
              سیستم‌عامل <span>انتخاب کن</span>
            </div>
            <div className="platform-filter" aria-label="فیلتر سیستم‌عامل">
              <button
                type="button"
                className={os === "all" ? "selected" : ""}
                aria-pressed={os === "all"}
                onClick={() => setOs("all")}
              >
                همه <small>{faNumber(apps.length)}</small>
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
                    <small>{faNumber(counts[item])}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="results-bar">
            <div className="filter-pills-group">
              <div className="category-filter" aria-label="دسته‌بندی برنامه‌ها">
                {(["all", "mobile", "desktop", "apple", "router", "tool"] as const).map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={cat === item ? "active" : ""}
                    aria-pressed={cat === item}
                    onClick={() => setCat(item)}
                  >
                    {item === "all" ? "همهٔ دسته‌ها" : catLabel[item]}
                  </button>
                ))}
              </div>
              <div className="source-filter" aria-label="فیلتر مسیر دانلود">
                <button
                  type="button"
                  className={sourceFilter === "all" ? "active" : ""}
                  aria-pressed={sourceFilter === "all"}
                  onClick={() => setSourceFilter("all")}
                >
                  همه منابع
                </button>
                <button
                  type="button"
                  className={sourceFilter === "play" ? "active" : ""}
                  aria-pressed={sourceFilter === "play"}
                  onClick={() => setSourceFilter(sourceFilter === "play" ? "all" : "play")}
                >
                  <PlayIcon /> Google Play <small>{faNumber(playTotal)}</small>
                </button>
                <button
                  type="button"
                  className={sourceFilter === "appstore" ? "active" : ""}
                  aria-pressed={sourceFilter === "appstore"}
                  onClick={() => setSourceFilter(sourceFilter === "appstore" ? "all" : "appstore")}
                >
                  <AppleStoreIcon /> App Store <small>{faNumber(appStoreTotal)}</small>
                </button>
                <button
                  type="button"
                  className={sourceFilter === "github-files" ? "active" : ""}
                  aria-pressed={sourceFilter === "github-files"}
                  onClick={() => setSourceFilter(sourceFilter === "github-files" ? "all" : "github-files")}
                >
                  <GithubIcon /> فایل مستقیم گیت‌هاب <small>{faNumber(directTotal)}</small>
                </button>
              </div>
            </div>
            <div className="results-count" role="status" aria-live="polite" aria-atomic="true">
              <span>
                <b>{faNumber(results.length)}</b> برنامه یافت شد
              </span>
              {active && (
                <button type="button" onClick={clear}>
                  حذف فیلترها <X size={13} />
                </button>
              )}
            </div>
          </div>

          {active && (
            <div className="active-filters" aria-label="فیلترهای فعال">
              {os !== "all" && (
                <button type="button" onClick={() => setOs("all")}>
                  سیستم‌عامل: {compactOs[os]} <X size={12} />
                </button>
              )}
              {cat !== "all" && (
                <button type="button" onClick={() => setCat("all")}>
                  دسته: {catLabel[cat]} <X size={12} />
                </button>
              )}
              {sourceFilter !== "all" && (
                <button type="button" onClick={() => setSourceFilter("all")}>
                  منبع: {sourceFilterLabel[sourceFilter]} <X size={12} />
                </button>
              )}
              {query && (
                <button type="button" onClick={() => setQuery("")}>
                  جست‌وجو: «{query}» <X size={12} />
                </button>
              )}
            </div>
          )}

          {results.length ? (
            <div className="app-grid">
              {results.map((app, index) => (
                <AppCard key={app.name} app={app} index={index} onBeforeOpen={onBeforeOpenApp} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Search size={26} />
              <h3>چیزی با این فیلتر پیدا نکردیم</h3>
              <p>می‌تونی یکی از جست‌وجوهای محبوب زیر رو امتحان کنی یا فیلترها رو پاک کنی.</p>
              <div className="empty-suggestions">
                {quickSearchTerms.map((term) => (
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
                پاک کردن همهٔ فیلترها
              </button>
            </div>
          )}
        </section>
        <TeamBanner />
        <Guide />
      </main>
      <Footer />
    </>
  );
}

function Guide() {
  return (
    <section id="guide" className="shell guide-strip">
      <div className="guide-symbol">
        <BookOpen size={22} />
      </div>
      <div>
        <span className="guide-eyebrow">از کجا شروع کنم؟</span>
        <h2>سه قدم تا راه‌اندازی</h2>
      </div>
      <div className="guide-steps">
        <span>
          <b>۱</b> برنامه را انتخاب کن
        </span>
        <span>
          <b>۲</b> نسخهٔ سازگار را نصب کن
        </span>
        <span>
          <b>۳</b> کانفیگ مناسب وارد کن
        </span>
      </div>
      <a href={SUB_SITE} target="_blank" rel="noreferrer noopener">
        دیدن کانفیگ‌ها <ArrowUpRight size={15} />
      </a>
    </section>
  );
}

function TeamBanner() {
  return (
    <section id="team" className="shell team-banner" aria-label="تیم ماتریکس">
      <div className="team-copy">
        <span className="team-eyebrow">
          <span className="status-dot" /> BUILT BY MATRIX TEAM
        </span>
        <h2>
          ساخته‌شده با <span>♥</span> برای <span>اتصال آزاد</span>
        </h2>
        <p>
          تیم ماتریکس مجموعه‌ای از ابزارها، کانفیگ‌ها و راهنماها رو به‌صورت متن‌باز و رایگان آماده می‌کنه. اگر این مجموعه برات مفید بود، می‌تونی با ستاره دادن روی گیت‌هاب یا معرفی به دوستات از ما حمایت کنی.
        </p>
        <div className="team-actions">
          <a className="team-btn team-btn--primary" href={SUB_REPO} target="_blank" rel="noreferrer noopener">
            <GithubIcon className="team-btn-icon" /> گیت‌هاب ماتریکس <ArrowUpRight size={14} />
          </a>
          <a className="team-btn team-btn--ghost" href={SUB_CHECKER} target="_blank" rel="noreferrer noopener">
            <ShieldCheck size={14} /> چک‌کنندهٔ ساب
          </a>
          <a className="team-btn team-btn--ghost" href={MATRIX_SITE} target="_blank" rel="noreferrer noopener">
            <Globe size={14} /> سایت تیم <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
      <div className="team-visual">
        <img src={`${import.meta.env.BASE_URL}team-matrix.png`} alt="تصویر تیم ماتریکس" loading="lazy" decoding="async" />
        <span className="team-badge">
          <MatrixMark />
          <span>MATRIX · OPEN SOURCE · 2026</span>
        </span>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="site-footer shell">
      <div className="footer-brand">
        <MatrixMark />
        <div>
          <b>MATRIX VPN</b>
          <span>یک راهنمای ساده برای انتخاب بهتر.</span>
        </div>
      </div>
      <p>
        لینک‌ها به منابع معرفی‌شده هدایت می‌شوند. قیمت و سازگاری را در صفحهٔ ارائه‌دهنده بررسی کنید. نشان‌ها متعلق به صاحبان پروژه‌ها هستند؛ بخشی از داده‌ها از{" "}
        <a href="https://huarun.win/" target="_blank" rel="noreferrer noopener">
          Huārun.win
        </a>{" "}
        گردآوری شده است.
      </p>
      <div className="footer-links">
        <a href={SUB_REPO} target="_blank" rel="noreferrer noopener" className="footer-link-main">
          مخزن کانفیگ <span>★</span> در گیت‌هاب <ArrowUpRight size={13} />
        </a>
        <a href={SUB_CHECKER} target="_blank" rel="noreferrer noopener" className="footer-link-sub">
          چک‌کنندهٔ آنلاین ساب <ArrowUpRight size={11} />
        </a>
        <a href={MATRIX_SITE} target="_blank" rel="noreferrer noopener" className="footer-link-sub">
          ساخته شده با <span>♥</span> توسط Matrix Team <ArrowUpRight size={11} />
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
  const isPlay = link.kind === "play";
  const title = isPlay
    ? "ورود به Google Play"
    : link.kind === "appstore"
      ? "دریافت از App Store"
      : link.kind === "microsoft"
        ? "دریافت از Microsoft Store"
        : "دریافت از F-Droid";
  const subtitle = isPlay
    ? "نصب و به‌روزرسانی مستقیم از فروشگاه رسمی گوگل"
    : link.kind === "appstore"
      ? "باز کردن صفحهٔ رسمی برنامه در اپ استور اپل"
      : link.kind === "microsoft"
        ? "باز کردن صفحهٔ برنامه در فروشگاه مایکروسافت"
        : "باز کردن نسخهٔ متن‌باز در فروشگاه اف‌دروید";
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

function fileFormat(filename: string) {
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
  if (n.endsWith(".tar.gz")) return "TGZ";
  if (n.endsWith(".7z")) return "7Z";
  return "FILE";
}
function isRecommendedFile(filename: string, os: OS, allFiles: FileAsset[]) {
  const n = filename.toLowerCase();
  if (/(?:beta|alpha|nightly|unsigned|(?:^|[-_. ])rc(?:[-_.0-9]|$))/.test(n)) return false;
  if (os === "android") {
    if (n.includes("universal")) return true;
    const hasUniversal = allFiles.some((f) => f.name.toLowerCase().includes("universal"));
    return !hasUniversal && (n.includes("arm64") || n.includes("aarch64"));
  }
  if (os === "windows") {
    return (
      (n.endsWith(".exe") || n.endsWith(".msi") || n.endsWith(".msix")) &&
      (n.includes("x64") || n.includes("win64") || n.includes("amd64") || n.includes("64"))
    );
  }
  if (os === "macos") {
    return n.includes("universal") || n.includes("arm64") || n.includes("aarch64");
  }
  return false;
}
function fileDescription(filename: string, releaseTag: string) {
  const n = filename.toLowerCase();
  const releaseChannel = `${n} ${releaseTag.toLowerCase()}`;
  const format = fileFormat(filename);
  let architecture = "";
  if (n.includes("universal")) architecture = "نسخهٔ عمومی (همه گوشی‌ها)";
  else if (n.includes("arm64") || n.includes("aarch64") || n.includes("apple.pkg"))
    architecture = "ARM64 (معمول برای دستگاه‌های جدید)";
  else if (n.includes("armeabi") || n.includes("armv7") || n.includes("arm7")) architecture = "ARM 32-bit";
  else if (n.includes("x86_64") || n.includes("x64") || n.includes("amd64") || n.includes("intel.pkg") || /[-_]64\./.test(n))
    architecture = "64-bit / x64";
  else if (n.includes("x86") || n.includes("win32") || /[-_]32\./.test(n)) architecture = "32-bit / x86";
  const isPreview = /(?:beta|alpha|nightly|(?:^|[-_. ])rc(?:[-_.0-9]|$))/.test(releaseChannel);
  const notes = [
    architecture,
    n.includes("portable") ? "پرتابل" : "",
    isPreview ? "آزمایشی" : "",
    n.includes("unsigned") ? "بدون امضا" : "",
  ].filter(Boolean);
  return `${format} ${notes.length ? `· ${notes.join(" · ")}` : "· فایل دانلود"}`;
}

function FileRow({ file, recommended }: { file: FileAsset; recommended?: boolean }) {
  return (
    <a
      className={`file-row ${recommended ? "file-row--recommended" : ""}`}
      href={file.url}
      target="_blank"
      rel="noreferrer noopener"
    >
      <span className="file-type">{fileFormat(file.name)}</span>
      <span className="file-copy">
        <strong>
          {fileDescription(file.name, file.tag)}
          {recommended && <em className="file-rec-badge">پیشنهادی</em>}
        </strong>
        <small dir="ltr" title={file.name}>
          {file.name}
        </small>
      </span>
      <span className="file-version" dir="ltr">
        {file.tag}
      </span>
      <span className="file-download" aria-label="دانلود">
        <ArrowDownToLine size={17} />
      </span>
    </a>
  );
}

function SourceRow({ link }: { link: Link }) {
  const title =
    link.kind === "github"
      ? link.label
        ? `گیت‌هاب · ${link.label}`
        : "انتشارهای گیت‌هاب"
      : link.kind === "site"
        ? "وب‌سایت پروژه"
        : link.kind === "telegram"
          ? "کانال تلگرام"
          : link.kind === "reference"
            ? "صفحهٔ معرفی (منبع ثالث)"
            : cardSourceLabels[link.kind];
  return (
    <a className="source-row" href={link.url} target="_blank" rel="noreferrer noopener">
      <span className="source-row-icon">
        <SourceGlyph kind={link.kind} />
      </span>
      <span>
        {title}
        <small>
          {link.kind === "github"
            ? "نسخه‌ها و فایل‌های بیشتر"
            : link.kind === "telegram"
              ? "مشاهدهٔ لینک معرفی‌شده"
              : link.kind === "reference"
                ? "فقط اطلاعات؛ دانلود تأیید نشده"
                : "باز کردن پیوند"}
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
  onBack,
  onToast,
}: {
  app: ClientApp;
  onBack: () => void;
  onToast: (msg: string, icon?: "check" | "lock") => void;
}) {
  const [selectedOs, setSelectedOs] = useState<OS>(app.os[0]);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setSelectedOs(app.os[0]);
    setCopied(false);
  }, [app]);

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
  const stores = storesFor(app, selectedOs);
  const directLinks = app.links.filter((link) => link.kind === "direct" && link.platform === platform);
  const specificGithub = app.links.filter((link) => link.kind === "github" && link.platform === platform);
  const githubLinks = specificGithub.length ? specificGithub : app.links.filter((link) => link.kind === "github" && !link.platform);
  const sources = app.links.filter((link) => ["github", "site", "telegram", "reference"].includes(link.kind));
  const osList = osOrder.filter((os) => app.os.includes(os) && !(os === "router" && app.os.includes("openwrt")));
  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === "ArrowLeft") next = (index + 1) % osList.length;
    else if (event.key === "ArrowRight") next = (index - 1 + osList.length) % osList.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = osList.length - 1;
    else return;
    event.preventDefault();
    setSelectedOs(osList[next]);
    document.getElementById(`os-tab-${osList[next]}`)?.focus();
  };
  const firstStore = app.links.find((link) => ["play", "appstore", "microsoft"].includes(link.kind));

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
      onToast("لینک اختصاصی برنامه کپی شد", "check");
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <>
      <main id="main-content" tabIndex={-1} className="shell detail-page">
        <div className="detail-topbar">
          <nav className="breadcrumb" aria-label="مسیر صفحه">
            <a href="#/">خانه</a>
            <ChevronLeft size={14} />
            <a href="#/">برنامه‌ها</a>
            <ChevronLeft size={14} />
            <span dir="ltr">{app.name}</span>
          </nav>
          <button type="button" onClick={onBack} className="back-link">
            <ArrowLeft size={15} /> برگشت به همه برنامه‌ها
          </button>
        </div>

        <section className="detail-hero">
          <div className="detail-main-heading">
            <AppIcon app={app} size="large" />
            <div className="detail-title">
              <div className="detail-title-line">
                <h1 dir="ltr">{app.name}</h1>
                <span>{catLabel[app.cat]}</span>
              </div>
              <p>
                {app.fa}
                {app.alias ? ` · ${app.alias}` : ""}
              </p>
              <div className="detail-meta">
                <span>
                  <ShieldCheck size={14} /> {app.price}
                </span>
                <span>
                  <Layers3 size={14} /> هسته: <b dir="ltr">{app.core}</b>
                </span>
              </div>
            </div>
          </div>
          <p className="detail-description">{app.desc}</p>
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
            <button className="copy-link" type="button" onClick={onCopy} data-allow-copy>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "لینک کپی شد" : "کپی لینک صفحه"}
            </button>
          </div>
        </section>

        <div className="detail-layout">
          <div className="detail-content">
            <section className="download-panel" id="downloads">
              <div className="panel-heading">
                <div>
                  <span className="section-kicker">
                    <span /> دانلود برنامه
                  </span>
                  <h2>نسخهٔ مناسب دستگاهت رو بگیر</h2>
                  <p>اول سیستم‌عاملت رو انتخاب کن؛ بعد یکی از مسیرهای موجود رو باز کن.</p>
                </div>
                <span className="download-heading-icon">
                  <ArrowDownToLine size={21} />
                </span>
              </div>
              <div className="detail-tabs" role="tablist" aria-label="انتخاب سیستم‌عامل">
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
                      {pathCount > 0 && <small className="tab-count">{faNumber(pathCount)}</small>}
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
              >
                <div className="download-platform-title">
                  <div>
                    <span className="green-dot" />
                    <h3>دانلود برای {osLabel[selectedOs]}</h3>
                  </div>
                  <span>{faNumber(stores.length + directLinks.length + files.length)} مسیر موجود</span>
                </div>
                {stores.length > 0 && (
                  <>
                    <div className="download-label">فروشگاه‌های رسمی و نصب آسان</div>
                    <div className="store-list">
                      {stores.map((link) => (
                        <StoreButton key={link.url} link={link} />
                      ))}
                    </div>
                    {selectedOs !== "android" && stores.some((store) => store.kind === "appstore") && (
                      <p className="small-hint">
                        دسترسی، قیمت و سازگاری نسخهٔ اپل ممکن است با توجه به منطقه و دستگاه متفاوت باشد.
                      </p>
                    )}
                  </>
                )}
                {(files.length > 0 || directLinks.length > 0) && (
                  <>
                    <div className="download-label download-label--files">
                      <span>فایل‌های دانلود مستقیم</span>
                      <span>{files.length ? "فایل‌های گیت‌هاب و منابع رسمی" : "دانلود از منبع رسمی"}</span>
                    </div>
                    <div className="file-list">
                      {directLinks.map((link) => (
                        <a className="file-row" href={link.url} target="_blank" rel="noreferrer noopener" key={link.url}>
                          <span className="file-type">{fileFormat(link.url)}</span>
                          <span className="file-copy">
                            <strong>{link.label || "دانلود مستقیم"}</strong>
                            <small>از منبع معرفی‌شده توسط پروژه</small>
                          </span>
                          <span className="file-download">
                            <ArrowDownToLine size={17} />
                          </span>
                        </a>
                      ))}
                      {files.map((file) => (
                        <FileRow
                          key={file.url}
                          file={file}
                          recommended={isRecommendedFile(file.name, selectedOs, files)}
                        />
                      ))}
                    </div>
                    {files.length > 0 && (
                      <p className="pinned-note">
                        <BadgeInfo size={15} /> فایل‌های گیت‌هاب به نسخهٔ درج‌شده اشاره می‌کنند؛ برای نسخه‌های جدیدتر صفحهٔ انتشار پروژه را ببین.
                      </p>
                    )}
                  </>
                )}
                {stores.length === 0 && files.length === 0 && directLinks.length === 0 && (
                  <div className="no-download">
                    <CircleHelp size={21} />
                    <div>
                      <strong>فایل مستقلی برای این دستگاه در فهرست نیست.</strong>
                      <p>برای بررسی اطلاعات و مسیرهای موجود، منابع معرفی‌شده را ببین.</p>
                    </div>
                  </div>
                )}
                {githubLinks.length > 0 && (
                  <div className="github-download-links">
                    {githubLinks.map((link) => (
                      <a key={link.url} href={link.url} target="_blank" rel="noreferrer noopener">
                        <GithubIcon />
                        {link.url.endsWith("/releases") ? "دیدن همهٔ نسخه‌ها در GitHub" : "باز کردن پروژه در GitHub"}
                        <ArrowUpRight size={15} />
                      </a>
                    ))}
                  </div>
                )}
                {selectedOs === "android" && !stores.some((store) => store.kind === "play") && (
                  <p className="availability-note">
                    <BadgeInfo size={15} /> برای این برنامه لینک قابل‌تأیید گوگل‌پلی در فهرست وجود ندارد؛ از فایل‌های مستقیم گیت‌هاب یا منابع معرفی‌شده استفاده کن.
                  </p>
                )}
                {firstStore && selectedOs === "ios" && (
                  <p className="availability-note">
                    <BadgeInfo size={15} /> دسترسی به اپ استور ممکن است به کشور حساب کاربری (Apple ID) بستگی داشته باشد.
                  </p>
                )}
              </div>
            </section>
            <section className="tips-panel">
              <div className="tips-title">
                <CircleHelp size={19} />
                <h2>قبل از دانلود بدون</h2>
              </div>
              <details>
                <summary>
                  کدوم فایل رو انتخاب کنم؟ <ChevronDown size={16} />
                </summary>
                <p>
                  فایل را بر اساس سیستم‌عامل و معماری دستگاه انتخاب کن. برای بیشتر گوشی‌های اندرویدی جدید، ARM64 مناسب است؛ نسخهٔ Universal در صورت وجود، انتخاب عمومی‌تری است. فایل‌های علامت‌گذاری‌شده با «پیشنهادی» برای اغلب کاربران بهترین گزینه هستند.
                </p>
              </details>
              <details>
                <summary>
                  آیا خود برنامه کانفیگ دارد؟ <ChevronDown size={16} />
                </summary>
                <p>
                  بسیاری از کلاینت‌ها فقط ابزار اتصال هستند و به سرور یا لینک اشتراک سازگار نیاز دارند. می‌توانید از مخزن کانفیگ ماتریکس برای تست استفاده کنید.
                </p>
              </details>
              <details>
                <summary>
                  کانفیگ‌های عمومی امن هستند؟ <ChevronDown size={16} />
                </summary>
                <p>
                  کانفیگ‌های عمومی را اشخاص ثالث ارائه می‌کنند و اتصال یا امنیت آن‌ها تضمین‌شده نیست. برای کارهای حساس و اطلاعات بانکی از آن‌ها استفاده نکن.
                </p>
              </details>
            </section>
          </div>
          <aside className="detail-sidebar">
            <div className="info-panel">
              <h2>دربارهٔ این برنامه</h2>
              <div>
                <span>دسته‌بندی</span>
                <b>{catLabel[app.cat]}</b>
              </div>
              <div>
                <span>هسته</span>
                <b dir="ltr">{app.core}</b>
              </div>
              <div>
                <span>هزینه</span>
                <b>{app.price}</b>
              </div>
              <div>
                <span>پلتفرم‌ها</span>
                <b>{faNumber(app.os.length)} مورد</b>
              </div>
              <p>
                <ShieldCheck size={16} /> اطلاعات نهایی و مجوز هر برنامه را در منبع پروژه بررسی کن.
              </p>
            </div>
            {sources.length > 0 && (
              <div className="sources-panel">
                <div className="sidebar-title">
                  <h2>منابع برنامه</h2>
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
              <p>دانلود را از منابع مورد اعتماد انجام بده. سرورها و کانفیگ‌های عمومی متعلق به اشخاص ثالث هستند.</p>
            </div>
          </aside>
        </div>

        {relatedApps.length > 0 && (
          <section className="related-section" aria-label="برنامه‌های مشابه">
            <div className="related-heading">
              <div>
                <span className="section-kicker">
                  <span /> پیشنهاد مشابه
                </span>
                <h2>کلاینت‌های مرتبط</h2>
              </div>
              <button type="button" onClick={onBack} className="related-all">
                دیدن همهٔ برنامه‌ها <ArrowLeft size={14} />
              </button>
            </div>
            <div className="app-grid">
              {relatedApps.map((item, index) => (
                <AppCard key={item.name} app={item} index={index} />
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
  const [hash, setHash] = useState(() => window.location.hash);
  const [transitionKey, setTransitionKey] = useState(0);
  const [filters, setFilters] = useState<CatalogFilters>(defaultFilters);
  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [toast, setToast] = useState<{ msg: string; icon: "check" | "lock" } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const lastProtectToast = useRef(0);
  const savedScrollY = useRef<number | null>(null);

  const showToast = (msg: string, icon: "check" | "lock" = "check") => {
    setToast({ msg, icon });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    const onHash = () => {
      const nextHash = window.location.hash;
      if (!nextHash.startsWith("#/")) return;
      setHash(nextHash);
      setTransitionKey((k) => k + 1);
      if (!nextHash.startsWith("#/apps/") && savedScrollY.current !== null) {
        const restoreY = savedScrollY.current;
        savedScrollY.current = null;
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: restoreY, behavior: "instant" as ScrollBehavior });
        });
      } else {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      setShowTop(y > 480);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Refined copy/context protection
  useEffect(() => {
    const notifyProtected = () => {
      const now = Date.now();
      if (now - lastProtectToast.current > 4000) {
        lastProtectToast.current = now;
        showToast("محتوای Matrix VPN محافظت شده است", "lock");
      }
    };
    const prevent = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("input, textarea, [data-allow-copy]")) return;
      e.preventDefault();
      notifyProtected();
    };
    const onContext = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("input, textarea, a[href], button, [data-allow-copy]")) return;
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

  const slug = hash.startsWith("#/apps/") ? decodeSlug(hash.slice("#/apps/".length)) : "";
  const selectedApp = slug ? apps.find((app) => slugify(app.name) === slug) : undefined;

  useEffect(() => {
    document.title = selectedApp
      ? `${selectedApp.name} · دانلود و جزئیات | Matrix VPN`
      : "Matrix VPN · فهرست کلاینت‌های VPN و پروکسی";
  }, [selectedApp]);

  const scrollTo = (id: string) => {
    if (slug) {
      savedScrollY.current = null;
      window.location.hash = "#/";
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }), 120);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const rememberHomeScroll = () => {
    savedScrollY.current = window.scrollY;
  };

  const onBack = () => {
    window.location.hash = "#/";
  };

  return (
    <div className="app-shell" dir="rtl">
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
        پرش به محتوای اصلی
      </a>
      <Header
        isDetail={Boolean(slug)}
        scrolled={scrolled}
        onCatalog={() => scrollTo("catalog")}
        onGuide={() => scrollTo("guide")}
        onTeam={() => scrollTo("team")}
      />
      {!slug && (
        <div key={`home-${transitionKey}`} className="page-enter">
          <Home filters={filters} setFilters={setFilters} onBeforeOpenApp={rememberHomeScroll} />
        </div>
      )}
      {selectedApp ? (
        <div key={`detail-${selectedApp.name}-${transitionKey}`} className="page-enter--detail">
          <Detail app={selectedApp} onBack={onBack} onToast={showToast} />
        </div>
      ) : slug ? (
        <main id="main-content" tabIndex={-1} key={`nf-${transitionKey}`} className="shell not-found page-enter">
          <Sparkles />
          <h1>این برنامه پیدا نشد.</h1>
          <a href="#/">بازگشت به فهرست برنامه‌ها</a>
        </main>
      ) : null}

      {slug && selectedApp && (
        <button type="button" className="float-nav" onClick={onBack} aria-label="بازگشت به فهرست">
          <ArrowLeft size={16} />
          <span>فهرست</span>
        </button>
      )}

      {showTop && (
        <button
          type="button"
          className="scroll-top-btn"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="بازگشت به بالا"
          title="بازگشت به بالا"
        >
          <ArrowUp size={17} />
        </button>
      )}

      {toast && (
        <div className="toast-pill" role="status" aria-live="polite">
          {toast.icon === "check" ? <Check size={14} /> : <Lock size={14} />}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
