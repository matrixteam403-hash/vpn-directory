# Matrix VPN Directory

فهرست جامع و دوزبانه (فارسی/انگلیسی) کلاینت‌های VPN و پروکسی با صفحهٔ اختصاصی هر برنامه، جست‌وجوی سریع، فیلتر سیستم‌عامل و دسته‌بندی، و مسیر دانلود (Google Play، App Store، Microsoft Store، F-Droid و فایل‌های مستقیم انتشار گیت‌هاب).

## امکانات

- **۷۲ کلاینت** در ۹ پلتفرم با آیکون رسمی و توضیح کوتاه فارسی و انگلیسی.
- **جست‌وجوی زنده** روی نام، هسته، توضیح، سیستم‌عامل و مترادف‌های فارسی/انگلیسی (مثلاً «آیفون» یا «iphone»).
- **فیلترها**: سیستم‌عامل، دسته‌بندی (موبایل، دسکتاپ، اپل، روتر، هسته و ابزار) و منبع دانلود؛ به‌همراه مرتب‌سازی و نمایش شمارندهٔ نتایج نسبت به کل فهرست.
- **صفحهٔ اختصاصی هر برنامه** با تب‌های سیستم‌عامل، فایل‌های مستقیم، فروشگاه‌ها، منابع پروژه و کلاینت‌های مشابه.
- **دسترس‌پذیری**: پرش به محتوای اصلی، فوکوس واضح، برچسب‌های `aria`، انتقال تب‌ها با کلید جهت‌دار و احترام به `prefers-reduced-motion`.
- **ریسپانسیو** از ۳۲۰ تا ۱۴۴۰ پیکسل بدون سرریز افقی؛ طراحی تیره با اکسنت سبز (`#22c55e` / `#4ade80`).
- **بدون CDN خارجی**: فونت Vazirmatn به‌صورت محلی در `public/fonts` قرار دارد و خروجی تک‌فایلی (`vite-plugin-singlefile`) است.

## ساختار

| مسیر | نقش |
| --- | --- |
| `src/data.ts` | دادهٔ برنامه‌ها، پلتفرم‌ها و لینک‌ها |
| `src/i18n.ts` | متن‌های فارسی و انگلیسی |
| `src/App.tsx` | هدر، هیرو، فهرست، فیلترها و صفحهٔ جزئیات |
| `src/index.css` | استایل و لایه‌های ریسپانسیو |
| `public/app-icons` | آیکون‌های رسمی برنامه‌ها |
| `public/fonts` | فونت محلی Vazirmatn |
| `src/release-manifest.json` | فایل‌های انتشار گیت‌هاب |

## لینک‌های مهم

- **نسخهٔ آنلاین سایت (Live)**: [https://matrixteam.cv/vpn-directory/](https://matrixteam.cv/vpn-directory/)
- **آینهٔ GitHub Pages**: [https://matrixteam.cv/vpn-directory/](https://matrixteam.cv/vpn-directory/)
- **مخزن پروژه در GitHub**: [https://github.com/matrixteam403-hash/vpn-directory](https://github.com/matrixteam403-hash/vpn-directory)
- **مخزن کانفیگ رایگان (Matrix Sub)**: [https://github.com/matrixteam403-hash/v2ray-sub](https://github.com/matrixteam403-hash/v2ray-sub)
- **سایت Matrix Sub**: [https://matrixteam.cv/v2ray-sub/](https://matrixteam.cv/v2ray-sub/)
- **چک‌کنندهٔ آنلاین ساب (Sub Checker)**: [https://matrixteam.cv/v2ray-sub/sub-checker/](https://matrixteam.cv/v2ray-sub/sub-checker/)
- **وب‌سایت تیم ماتریکس**: [https://matrixteam.cv/](https://matrixteam.cv/)

## اجرا

```bash
npm install
npm run dev
```

برای ساخت نسخهٔ قابل انتشار و بررسی تایپ‌ها:

```bash
npx tsc --noEmit
npm run build
```

خروجی در پوشهٔ `dist` ساخته می‌شود. سایت کاملاً ایستا است و به بک‌اند یا کلید API نیاز ندارد. نشانی صفحه‌های برنامه‌ها از `#/apps/...` استفاده می‌کند تا باز کردن مستقیم و بازخوانی صفحه در میزبانی ایستا و زیرمسیر GitHub Pages به‌درستی کار کند.

## به‌روزرسانی اطلاعات

- اطلاعات برنامه‌ها و لینک فروشگاه‌ها در `src/data.ts` قرار دارند.
- آیکون‌های رسمی در `public/app-icons` و نگاشت آن‌ها در `src/icon-manifest.json` ذخیره شده‌اند.
- فایل `src/release-manifest.json` یک نسخهٔ آماده از فایل‌های انتشار گیت‌هاب است. لینک هر فایل به یک نسخهٔ مشخص اشاره می‌کند و لینک صفحهٔ Releases نیز برای دریافت نسخه‌های جدیدتر در دسترس است.
- اسکریپت‌های اختیاری `scripts/collect_icons.py` و `scripts/collect_releases.py` برای به‌روزرسانی داده‌ها با پایتون (`requests`، `beautifulsoup4` و `Pillow`) فراهم شده‌اند.
- بخشی از داده‌های اولیهٔ کلاینت‌ها با الهام از [Huārun.win](https://huarun.win/) گردآوری شده است.

---

> دسترسی به فروشگاه‌ها، نسخه‌ها و قیمت‌ها ممکن است به‌مرور یا بر اساس منطقه تغییر کند. کانفیگ‌ها و سرورهای عمومی توسط اشخاص ثالث ارائه می‌شوند و امنیت یا اتصال آن‌ها تضمین نشده است.
