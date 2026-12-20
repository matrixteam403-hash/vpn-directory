# Matrix VPN Directory

فهرست جامع و دوزبانه (فارسی/انگلیسی) کلاینت‌های VPN و پروکسی با صفحهٔ اختصاصی هر برنامه، جست‌وجوی سریع، فیلتر سیستم‌عامل و دسته‌بندی، و مسیر دانلود (Google Play، App Store، Microsoft Store، F-Droid و فایل‌های مستقیم انتشار گیت‌هاب).

- **نسخهٔ آنلاین**: [https://matrixteam.cv/vpn-directory/](https://matrixteam.cv/vpn-directory/)
- **مخزن پروژه**: [https://github.com/matrixteam403-hash/vpn-directory](https://github.com/matrixteam403-hash/vpn-directory)
- **پشتهٔ فنی**: React 19 · TypeScript · Vite 7 · Tailwind CSS 4 · lucide-react

## امکانات

- **۷۲ کلاینت** در ۹ پلتفرم با آیکون رسمی و توضیح کوتاه فارسی و انگلیسی.
- **جست‌وجوی زنده** روی نام، هسته، توضیح، سیستم‌عامل و مترادف‌های فارسی/انگلیسی (مثلاً «آیفون» یا «iphone»)؛ ارقام فارسی و عربی هم نرمال می‌شوند، پس «۷۲» و «72» یکی هستند.
- **فیلترها**: سیستم‌عامل، دسته‌بندی (موبایل، دسکتاپ، اپل، روتر، هسته و ابزار) و منبع دانلود؛ به‌همراه مرتب‌سازی و شمارندهٔ نتایج نسبت به کل فهرست. فیلترهای فعال جداگانه حذف می‌شوند.
- **صفحهٔ اختصاصی هر برنامه** با تب‌های سیستم‌عامل، فایل‌های مستقیم، فروشگاه‌ها، منابع پروژه و کلاینت‌های مشابه.
- **سئو**: عنوان و توضیح مخصوص هر صفحه، `og:title`/`og:description`، `canonical` و دادهٔ ساختاری `SoftwareApplication` برای هر برنامه.
- **دوزبانگی کامل** فارسی (RTL) و انگلیسی (LTR)، با حفظ انتخاب زبان در `localStorage`.
- **دسترس‌پذیری**: پرش به محتوای اصلی، فوکوس واضح، برچسب‌های `aria`، ناوبری تب‌ها با کلید جهت‌دار (آگاه از RTL)، بستن/پاک‌کردن جست‌وجو با `Escape` و احترام به `prefers-reduced-motion`.
- **ریسپانسیو** از ۳۲۰ تا ۱۴۴۰ پیکسل بدون سرریز افقی؛ طراحی تیره با اکسنت سبز (`#22c55e` / `#4ade80`).
- **بدون CDN خارجی**: فونت Vazirmatn به‌صورت محلی در `public/fonts` قرار دارد و خروجی تک‌فایلی (`vite-plugin-singlefile`) است.

## ساختار پروژه

| مسیر | نقش |
| --- | --- |
| `src/App.tsx` | هدر، هیرو، فهرست، فیلترها، صفحهٔ جزئیات، مسیر‌دهی hash و افکت‌های متا |
| `src/data.ts` | دادهٔ برنامه‌ها، پلتفرم‌ها و لینک‌ها |
| `src/i18n.ts` | متن‌های فارسی و انگلیسی (کلیدهای یکسان در هر دو زبان) |
| `src/index.css` | استایل، انیمیشن‌ها و لایه‌های ریسپانسیو |
| `src/icons.tsx` | آیکون‌های برند (Play، App Store، GitHub، Telegram و …) |
| `src/icon-manifest.json` | نگاشت نام برنامه به فایل آیکون |
| `src/release-manifest.json` | فایل‌های انتشار گیت‌هاب هر برنامه |
| `src/main.tsx` | نقطهٔ ورود |
| `src/utils/cn.ts` | ترکیب کلاس‌های CSS |
| `public/app-icons` | آیکون‌های رسمی برنامه‌ها |
| `public/fonts` | فونت محلی Vazirmatn (و مجوز OFL) |
| `public/team-matrix.png` | تصویر تیم ماتریکس |
| `scripts/collect_icons.py` | دانلود/به‌روزرسانی آیکون‌ها (پایتون) |
| `scripts/collect_releases.py` | ساخت اسنپ‌شات لینک‌های انتشار (پایتون) |
| `.github/workflows/deploy.yml` | تایپ‌چک، بیلد و انتشار روی GitHub Pages |
| `index.html` | متا‌تگ‌های پایه، `preload` فونت و ریشهٔ صفحه |
| `vite.config.ts` | تنظیمات Vite: `base: "./"`، تک‌فایلی، دسترسی شبکه |

## دستورها

```bash
npm install        # نصب وابستگی‌ها (یک بار)
npm run dev        # سرور توسعه با hot reload
npx tsc --noEmit   # بررسی تایپ‌ها بدون خروجی
npm run build      # بیلد نهایی در dist/
npm run preview    # پیش‌نمایش بیلد نهایی
```

خروجی در پوشهٔ `dist` ساخته می‌شود. سایت کاملاً ایستا است و به بک‌اند یا کلید API نیاز ندارد. نشانی صفحه‌های برنامه‌ها از `#/apps/...` استفاده می‌کند تا باز کردن مستقیم و بازخوانی صفحه در میزبانی ایستا و زیرمسیر GitHub Pages به‌درستی کار کند.

## به‌روزرسانی اطلاعات

- اطلاعات برنامه‌ها و لینک فروشگاه‌ها در `src/data.ts` قرار دارند.
- آیکون‌های رسمی در `public/app-icons` و نگاشت آن‌ها در `src/icon-manifest.json` ذخیره شده‌اند.
- فایل `src/release-manifest.json` یک نسخهٔ آماده از فایل‌های انتشار گیت‌هاب است. لینک هر فایل به یک نسخهٔ مشخص اشاره می‌کند و لینک صفحهٔ Releases نیز برای دریافت نسخه‌های جدیدتر در دسترس است.
- اسکریپت‌های اختیاری `scripts/collect_icons.py` و `scripts/collect_releases.py` برای به‌روزرسانی داده‌ها با پایتون (`requests`، `beautifulsoup4` و `Pillow`) فراهم شده‌اند. آن‌ها را از ریشهٔ پروژه اجرا کنید.
- بخشی از داده‌های اولیهٔ کلاینت‌ها با الهام از [Huārun.win](https://huarun.win/) گردآوری شده است.

## انتشار

با هر push روی شاخهٔ `main`، ورک‌فلوی `.github/workflows/deploy.yml` اجرا می‌شود:

1. `npm ci` وابستگی‌ها را از `package-lock.json` نصب می‌کند.
2. `npx tsc --noEmit && npm run build` تایپ‌ها را بررسی و بیلد می‌کند.
3. پوشهٔ `dist` روی GitHub Pages منتشر می‌شود.

برای اجرای دستی می‌توانید از Actions → «Deploy Matrix VPN Directory to GitHub Pages» → Run workflow استفاده کنید. اگر بیلد خطا داد، انتشار انجام نمی‌شود.

## لینک‌های مهم

- **نسخهٔ آنلاین سایت (Live)**: [https://matrixteam.cv/vpn-directory/](https://matrixteam.cv/vpn-directory/)
- **مخزن پروژه در GitHub**: [https://github.com/matrixteam403-hash/vpn-directory](https://github.com/matrixteam403-hash/vpn-directory)
- **مخزن کانفیگ رایگان (Matrix Sub)**: [https://github.com/matrixteam403-hash/v2ray-sub](https://github.com/matrixteam403-hash/v2ray-sub)
- **سایت Matrix Sub**: [https://matrixteam.cv/v2ray-sub/](https://matrixteam.cv/v2ray-sub/)
- **چک‌کنندهٔ آنلاین ساب (Sub Checker)**: [https://matrixteam.cv/v2ray-sub/sub-checker/](https://matrixteam.cv/v2ray-sub/sub-checker/)
- **وب‌سایت تیم ماتریکس**: [https://matrixteam.cv/](https://matrixteam.cv/)

## عیب‌یابی

| مشکل | علت رایج | راه‌حل |
| --- | --- | --- |
| صفحهٔ سفید بعد از باز کردن فایل `dist/index.html` | باز شدن با `file://` و محدودیت مسیرهای نسبی | با `npm run preview` یا یک سرور استاتیک ساده باز کنید |
| فونت درست نمایش داده نمی‌شود | میزبانی در زیرمسیر با مسیر مطلق فونت | مسیرها در CSS نسبی هستند (`./fonts/...`)؛ پوشهٔ `fonts` را کنار `index.html` کپی کنید |
| خطای تایپ در بیلد | ناسازگاری `Strings` در `src/i18n.ts` | هر کلید باید در `fa` و `en` موجود باشد؛ `npx tsc --noEmit` کلید گم‌شده را نشان می‌دهد |
| آیکون برنامه دیده نمی‌شود | نام فایل در `src/icon-manifest.json` با `public/app-icons` نمی‌خواند | نام فایل را یکی کنید (حروف کوچک و خط تیره) |
| لینک دانلود مستقیم ۴۰۴ می‌دهد | نسخهٔ انتشار حذف یا منتقل شده | از صفحهٔ Releases پروژه نسخهٔ جدید را بگیرید و `src/release-manifest.json` را به‌روز کنید |
| باز کردن مستقیم یک صفحهٔ برنامه ۴۰۴ می‌دهد | میزبانی بدون پشتیبانی از SPA | مسیرها با `#` هستند؛ آدرس را با `#/apps/...` باز کنید |
| محتوای قدیمی در مرورگر | کش Vite یا service worker قدیمی | سرور توسعه را ری‌استارت و صفحه را hard reload کنید |
| لینک یک برنامه در دسترس نیست (مثلاً ۴۰۳) | سایت مقصد ربات‌ها را می‌بندد | از مرورگر معمولی باز کنید؛ لینک خراب نیست |

---

> دسترسی به فروشگاه‌ها، نسخه‌ها و قیمت‌ها ممکن است به‌مرور یا بر اساس منطقه تغییر کند. کانفیگ‌ها و سرورهای عمومی توسط اشخاص ثالث ارائه می‌شوند و امنیت یا اتصال آن‌ها تضمین نشده است.
