# رفع Bunyan على موقع استضافة وتشغيله

يتكوّن التطبيق من ثلاثة أجزاء تعمل معاً:

```
المتصفح ──HTTPS──► [وكيل عكسي: Caddy/Nginx] ──► واجهة الويب (Next.js، المنفذ 3000)
                                                     │  (الجلسة في كوكي محمي)
                                                     ▼
                                       الواجهة البرمجية (NestJS، المنفذ 4000، على 127.0.0.1 فقط)
                                                     │
                                                     ▼
                                           PostgreSQL (أمان الصفوف RLS)
```

القاعدة الذهبية: **المنفذ 3000 فقط (خلف HTTPS) هو الذي يُعرَّض للإنترنت.** الواجهة البرمجية تستمع على `127.0.0.1` ولا تُعرَّض أبداً.

## ما الذي تحتاجه قبل البدء

1. خادم (VPS) أو خدمة استضافة تدعم Node.js 20+ أو Docker. أقل مواصفات مقترحة: 1 vCPU، 2 جيجابايت ذاكرة، 10 جيجابايت قرص.
2. نطاق (Domain) يشير إلى الخادم، مثل `bunyan.example.com`.
3. قاعدة PostgreSQL 14 أو أحدث (الأفضل 16) للإنتاج. (يمكن تجربة النسخة المدمجة PGlite لعرض صغير، لكنها لا تناسب عدة نسخ من التطبيق ولا النسخ الاحتياطي على مستوى قاعدة البيانات.)
4. ملف المستخدمين `private/users.xlsx`.
5. ثلاثة أسرار تولّدها بنفسك (انظر الخطوة 1).

## الطريقة 1: Docker Compose (الأسهل والموصى بها)

على الخادم (مثال Ubuntu): ثبّت Docker (`curl -fsSL https://get.docker.com | sh`) ثم:

```bash
# 1) ارفع مجلد المشروع إلى الخادم (git أو scp)، مثلاً إلى /opt/bunyan
cd /opt/bunyan

# 2) ولّد الأسرار (كل أمر مرة واحدة، واحفظ النتائج في مدير كلمات مرور)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"     # BUNYAN_MASTER_KEY
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"     # BUNYAN_BACKUP_KEY
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))" # POSTGRES_PASSWORD

# 3) أنشئ ملف الإعدادات
cp .env.example .env
#   حرّر .env: BUNYAN_MASTER_KEY, BUNYAN_BACKUP_KEY, POSTGRES_PASSWORD, WEB_ORIGIN=https://نطاقك
#   وأضف إن شئت: BUNYAN_SEED_DEMO=false لبدء مستودع فارغ

# 4) ضع ملف المستخدمين (خارج الصورة، يُركَّب للقراءة فقط)
mkdir -p private && cp /path/to/users.xlsx private/users.xlsx

# 5) غيّر النطاق في Caddyfile إلى نطاقك، ثم شغّل
docker compose up -d --build
docker compose logs -f bunyan      # راقب حتى تظهر "Bunyan is running"
```

افتح `https://نطاقك`. يحصل Caddy تلقائياً على شهادة HTTPS (يلزم أن يكون النطاق موجّهاً إلى الخادم والمنفذان 80 و443 مفتوحين).

ما يبقى على الخادم: `bunyan-data` (المفاتيح والنسخ الاحتياطية)، و`pg-data` (قاعدة البيانات). **انسخ المفاتيح والأسرار خارج الخادم**؛ بدونها لا تُقرأ النسخ الاحتياطية.

### تحديث التطبيق

```bash
git pull            # أو ارفع الملفات الجديدة
docker compose up -d --build
```

عمليات الترحيل (Migrations) تُطبَّق تلقائياً عند بدء التشغيل، وتُسجَّل في جدول `schema_migrations`.

## الطريقة 2: خادم عادي دون Docker (VPS + systemd + Caddy)

```bash
# Node.js 22 (Ubuntu)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs

# قاعدة البيانات
sudo apt-get install -y postgresql
sudo -u postgres psql -c "CREATE ROLE bunyan LOGIN CREATEROLE PASSWORD 'كلمة-مرور-قوية'" \
                      -c "CREATE DATABASE bunyan OWNER bunyan"

# التطبيق
sudo useradd --system --create-home --home-dir /opt/bunyan bunyan
sudo -u bunyan bash -lc 'cd /opt/bunyan && npm ci && npm run build'
```

أنشئ الملف `/etc/bunyan.env` (صلاحياته `chmod 600`) بالمحتوى:

```
NODE_ENV=production
DATABASE_URL=postgres://bunyan:كلمة-مرور-قوية@127.0.0.1:5432/bunyan
BUNYAN_DATA_DIR=/var/lib/bunyan
WEB_ORIGIN=https://bunyan.example.com
BUNYAN_MASTER_KEY=...
BUNYAN_BACKUP_KEY=...
```

والخدمة `/etc/systemd/system/bunyan.service`:

```ini
[Unit]
Description=Bunyan
After=network.target postgresql.service

[Service]
User=bunyan
WorkingDirectory=/opt/bunyan
EnvironmentFile=/etc/bunyan.env
ExecStart=/usr/bin/node scripts/start.mjs
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo mkdir -p /var/lib/bunyan && sudo chown bunyan:bunyan /var/lib/bunyan
sudo systemctl daemon-reload && sudo systemctl enable --now bunyan
# الوكيل العكسي: ثبّت Caddy ثم ضع في /etc/caddy/Caddyfile:
#   bunyan.example.com { reverse_proxy 127.0.0.1:3000 }
sudo systemctl reload caddy
```

اجعل جدار الحماية يسمح بـ 22 و80 و443 فقط (`ufw allow 22,80,443/tcp && ufw enable`).

## الطريقة 3: منصات الاستضافة المُدارة (Render وRailway وما يشبههما)

| الإعداد | القيمة |
|---|---|
| نوع الخدمة | Web Service (Node) |
| أمر البناء | `npm ci && npm run build` |
| أمر التشغيل | `node scripts/start.mjs` |
| المنفذ | يُقرأ تلقائياً من متغير `PORT` الذي تحدده المنصة (أو اضبط `WEB_PORT`) |
| قاعدة البيانات | أنشئ PostgreSQL مُداراً وضع عنوانه في `DATABASE_URL`. مستخدم القاعدة يلزم أن يملك `CREATEROLE` (أو اطلب من المسؤول تنفيذ `GRANT bunyan_app TO مستخدمك` بعد أول تشغيل) |
| قرص دائم | اربط قرصاً بالمسار `BUNYAN_DATA_DIR` (للمفاتيح والنسخ الاحتياطية) |
| ملف المستخدمين | ارفعه كملف سري (Secret File) إلى `private/users.xlsx` أو اضبط `BUNYAN_USERS_FILE` على مساره. **لا ترفعه داخل مستودع الشيفرة العام** |
| الأسرار | `BUNYAN_MASTER_KEY` و`BUNYAN_BACKUP_KEY` من إعدادات المنصة (Environment) |
| `WEB_ORIGIN` | العنوان العام الكامل بـ https |

> المنصات التي لا تسمح بعمليتين في خدمة واحدة تحتاج فصل الواجهة البرمجية عن واجهة الويب. ما يتغير: شغّل `node apps/api/dist/main.js` في خدمة خاصة (`API_HOST=0.0.0.0` داخل شبكة المنصة الخاصة فقط)، وفي خدمة الويب اضبط `BUNYAN_API_URL` على عنوانها الخاص. الأسهل استخدام الطريقة 1 أو 2.

## قائمة ما بعد النشر

1. افتح `https://نطاقك` وسجّل الدخول بمسؤول النظام؛ ستجد صفحة «عزل البيانات»: شغّل «فحص العزل» وتأكد أنه ناجح.
2. فعّل **التحقق بخطوتين** لحساب المسؤول (أمان حسابي).
3. في «سجل التدقيق» خذ **نقطة تحقق** ونزّل ملف النقاط والمفتاح العام واحفظهما خارج الخادم.
4. في «النسخ الاحتياطي» أنشئ نسخة وشغّل **اختبار الاستعادة**؛ يجب أن ينجح. (يُجرى النسخ الاحتياطي واختبار الاستعادة تلقائياً مرتين يومياً (كل 12 ساعة)، ويُحتفَظ بآخر 14 نسخة تلقائية، والنسخ اليدوية لا يحذفها الجدول؛ تُضبط بـ `BUNYAN_BACKUP_HOURS` و`BUNYAN_BACKUP_KEEP`.)
5. اضبط الدخول الموحّد إن لزم من «الهوية وتسجيل الدخول»:
   - OIDC: سجّل في مزوّد الهوية العنوان `https://نطاقك/sso/oidc/callback` ثم أدخل Issuer وClient ID وSecret.
   - SAML: سجّل `https://نطاقك/sso/saml/acs` (ACS) وبيانات الوصف من `/api/proxy/auth/saml/metadata?org=DTE661`، وأدخل عنوان الدخول وشهادة المزوّد.
   - لا ينشئ الدخول الموحّد حسابات: يجب أن يطابق اسم المستخدم حساباً في ملف المستخدمين.
6. غيّر أي كلمة مرور تجريبية: كل مستخدم من «أمان حسابي ← كلمة المرور» (12 حرفاً فما فوق).

## النسخ الاحتياطي والاستعادة

- النسخ مشفّرة (AES-256-GCM) وموقّعة (Ed25519) وتُحفظ في `BUNYAN_DATA_DIR/backups`. انسخها دورياً خارج الخادم، ومعها `BUNYAN_BACKUP_KEY` والمفتاح العام للتوقيع.
- اختبار الاستعادة داخل التطبيق يفتح النسخة، يتحقق من التوقيع والمجاميع الاختبارية، ويحمّل البيانات في قاعدة بيانات تجريبية ويقارن عدد الصفوف وسلسلة التدقيق.
- للنسخ الاحتياطي لقاعدة PostgreSQL نفسها استخدم أيضاً `pg_dump` المجدول من مزوّد الاستضافة.

## أمان إضافي موصى به

- اجعل القرص مشفّراً، وخزّن الأسرار في مدير أسرار المنصة لا في ملفات داخل المستودع.
- حدّد وصول SSH بالمفاتيح فقط، وفعّل التحديثات الأمنية التلقائية.
- يُرسل الخادم ترويسات الحماية (CSP وHSTS وX-Frame-Options...) تلقائياً؛ لا تُزلها من الوكيل العكسي.
- لا تضع `private/users.xlsx` أو `data/` أو `.env` في مستودع Git (مُستثناة في `.gitignore` و`.dockerignore`).

## مشاكل شائعة

| العَرَض | السبب والحل |
|---|---|
| `permission denied to set role "bunyan_app"` عند بدء الواجهة البرمجية | مستخدم القاعدة بلا `CREATEROLE`. امنحه الصلاحية أو نفّذ بصلاحيات المسؤول: `CREATE ROLE bunyan_app NOLOGIN; GRANT bunyan_app TO مستخدمك WITH SET TRUE;` |
| الصفحة بيضاء أو تعيد التوجيه لتسجيل الدخول دائماً | تأكد أن الوكيل العكسي يمرر `X-Forwarded-Proto` (Caddy يفعل ذلك تلقائياً) كي يُضبط الكوكي بخاصية `Secure` |
| عنوان العميل في السجل دائماً `127.0.0.1` | الوكيل لا يمرر `X-Forwarded-For`؛ استخدم Caddy أو أضف الترويسة في Nginx |
| فشل SSO بعد الدخول من المزوّد | `WEB_ORIGIN` غير مطابق للعنوان المسجّل لدى المزوّد |

## نسخة مطابقة لما على حاسوبك (Render وغيره)

لجعل الموقع المستضاف نسخة طبق الأصل من النظام المحلي (البيانات والمفاتيح معاً)، بهذا الترتيب:

1. **انشر الإصدار نفسه** على الموقع (آخر commit على `main`) وانتظر انتهاء النشر. السكربت يرفض النسخ إن اختلف هيكل القاعدتين.
2. **المفاتيح والإعدادات:** `node scripts/export-render-env.mjs` يكتب `private/render-env.txt` (مستبعد من Git) فيه مفتاح التشفير الرئيسي ومفتاح توقيع التدقيق وملف المستخدمين ومفاتيح الذكاء الاصطناعي وتحويل الصوت. أضف كل سطر في Environment على Render ثم احفظ، فيعاد تشغيل الخدمة. احذف الملف بعدها.
3. **البيانات:** أوقف النظام المحلي، ثم ضع رابط القاعدة في طرفيتك فقط: `$env:TARGET_DATABASE_URL = "..."`، وشغّل `node scripts/clone-database.mjs` (خطة بلا كتابة) ثم `node scripts/clone-database.mjs --apply`. يحفظ السكربت أولاً ما في القاعدة المستضافة في `private/target-backup-*.json`، وللتراجع: `--restore <الملف> --apply`.

لا تُنسخ الجلسات ورموز الواجهة البرمجية ومفاتيح عدم التكرار وقائمة ملفات النسخ الاحتياطي، فيسجّل الجميع دخولهم من جديد.

### رفع عملك المحلي إلى الموقع كل مرة

الجهاز هو المرجع والموقع نسخة منه: كل تغيير يُدخل على الموقع نفسه يُمحى عند الرفع التالي. بعد أن تضبط المفاتيح مرة واحدة، يتكرر الرفع بهذا الترتيب:

1. الكود: \`git push origin main\` وانتظر نجاح النشر على Render (أي تغيير على الهيكل أو الترحيلات يجب أن يصل أولاً).
2. أوقف النظام المحلي (Ctrl+C). السكربت يرفض العمل والنظام يعمل.
3. ضع الرابط مرة واحدة في الملف \`private/target.env\` بسطر \`TARGET_DATABASE_URL=...\` (المجلد مستبعد من Git)، أو في متغير بيئة الطرفية.
4. \`npm run publish:plan\` يقارن بلا كتابة، ثم \`npm run publish:data\` يرفع. يحفظ السكربت قبلها نسخة مما في الموقع في \`private/target-backup-*.json\`.

### أرقام الإصدار في التذييل

في أسفل كل صفحة سطر صغير بثلاث قيم، يظهر على جهازك وعلى الموقع، للتأكد من أن النسختين متطابقتان:

- **v01.0.0p**: إصدار المنصة (الحرف p). يقرأه من \`version.json\`، ويزيد برقم واحد عند كل رفع إلى GitHub: شغّل \`npm run version:bump\` قبل الـcommit.
- **v01.0.0d**: إصدار قاعدة البيانات (الحرف d). يُحفظ داخل القاعدة نفسها (جدول \`app_meta\`)، ويزيد عند كل \`npm run publish:data\` فيصل الموقع نفس الرقم.
- **#a1b2c3d**: بصمة محتوى البيانات (العناصر والعلاقات والمخططات والقرارات والمشاريع...). إن ظهرت البصمة نفسها هنا وعلى الموقع فالبيانات متطابقة، وتبقى كما هي عند تسجيل الدخول لأن الدخول لا يغيّر المحتوى.

الترقيم: الرقم الأخير من 0 إلى 99، وبعد 99 يزيد الرقم الأوسط (v01.0.99 ثم v01.1.0)، وبعد 99 فيه يزيد الأول.
