# نشر Bunyan على Hostwares — العنوان: https://dte661.hostwares.app

هذه النسخة (`Atlas_deploy`) مهيّأة للنشر؛ النسخة `Bunyan` تبقى للتشغيل المحلي (localhost).

## ما تغيّر في هذه النسخة عن الأصل
- `.env.example`: `WEB_ORIGIN=https://dte661.hostwares.app`، وقاعدة البيانات الخارجية `DATABASE_URL` مطلوبة، ومتغيرات `BUNYAN_USERS_B64` و`BUNYAN_AUDIT_SIGNING_KEY_B64` للاستضافة بلا ملفات مركّبة.
- في الإنتاج (`NODE_ENV=production`) يرفض التطبيق الإقلاع دون `BUNYAN_MASTER_KEY` (كي لا يُولَّد مفتاح على قرص مؤقت يضيع عند إعادة النشر).
- `scripts/start.mjs`: متغير `PORT` الذي تحدده المنصة له الأولوية.
- `Dockerfile`: فحص الصحة يتبع `PORT`.
- `Caddyfile`: النطاق `dte661.hostwares.app` (للخادم الخاص فقط؛ على Hostwares الـ HTTPS تتولاه المنصة).
- `scripts/hosting-secrets.mjs`: توليد المفاتيح وترميز ملف المستخدمين.

## الخطوات
1. **المستودع**: ارفع محتوى `Atlas_deploy` إلى مستودع GitHub **خاص (Private)**. المستثنيات مضبوطة في `.gitignore` (`data/` و`private/` و`.env` والمفاتيح). تأكد بـ `git status` أن `private/users.xlsx` و`data/` لا يظهران.
2. **قاعدة البيانات**: أنشئ PostgreSQL مُداراً (الإصدار 16 مفضّل) في Hostwares، وانسخ رابط الاتصال. المستخدم يلزم أن يملك `CREATEROLE`.
3. **الأسرار** على جهازك:
   ```
   node scripts/hosting-secrets.mjs keys
   node scripts/hosting-secrets.mjs users private/users.xlsx
   ```
   احفظ المفتاحين في مدير كلمات مرور خارج الخادم.
4. **المشروع في Hostwares**: اختر المستودع، والنوع Docker (يستخدم `Dockerfile`)، أو Node بأمر البناء `npm ci && npm run build` وأمر التشغيل `node scripts/start.mjs`. المنفذ يُقرأ من `PORT`.
5. **متغيرات البيئة** (Environment): `NODE_ENV=production`، `WEB_ORIGIN=https://dte661.hostwares.app`، `DATABASE_URL`، `BUNYAN_MASTER_KEY`، `BUNYAN_BACKUP_KEY`، `BUNYAN_USERS_B64`، `BUNYAN_DEFAULT_ORG=DTE661`، و`BUNYAN_SEED_DEMO=true` للعرض (أو `false` لمستودع فارغ).
6. **النطاق**: اربط `dte661.hostwares.app` بالمشروع (الشهادة تلقائية).
7. **القرص الدائم** (Volume) على `/data` للنسخ الاحتياطية والمفاتيح إن كان متاحاً؛ بدونه تضيع النسخ عند إعادة النشر (قاعدة البيانات نفسها آمنة لأنها خارجية).

## بعد النشر
افتح `https://dte661.hostwares.app/api/proxy/health` للتأكد، ثم اتبع «قائمة ما بعد النشر» في [DEPLOY.md](DEPLOY.md) (فحص العزل، التحقق بخطوتين، نقطة تحقق، نسخة احتياطية).

## تنبيه أمني
كلمات مرور المستخدمين في `users.xlsx` تُستخدم كما هي. بما أن الرابط عام، استخدم كلمات مرور قوية غير التجريبية قبل مشاركته، أو غيّرها من «أمان حسابي».
