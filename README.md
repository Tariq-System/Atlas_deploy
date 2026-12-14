# Bunyan · بُنيان

نسخة تعمل محلياً من منصة **Bunyan** (منصة بنية مؤسسية) ببناء مطابق للنقاط الأربع المختارة في الملف `ATLAS_Part1_Selected_Points.pptx`:

1. **النموذج الوصفي**: 55 نوع كائن، 130 نوع علاقة، 67 منظوراً، 45 مكوّناً، توسعة لكل جهة، علاقات مُتحقَّق منها، مخططات بترتيب تلقائي وتصدير وسجل إصدارات.
2. **الحوكمة وسير العمل**: الفصل بين المهام، مجموعات التغييرات، محرك سير العمل بقوالب جاهزة، الإشعارات والمهام والاستبيانات.
3. **الأمان وعزل البيانات**: أمان الصفوف (RLS) في قاعدة البيانات، OIDC وSAML والتحقق بخطوتين، الجلسات والرموز، تحديد المعدل وقفل الحسابات وتكرار الطلبات الآمن، نسخ احتياطية مشفّرة بـ AES-256 وموقّعة مع اختبار استعادة، وسجل تدقيق بسلسلة تجزئة ونقاط تحقق موقّعة.
4. **البنية والجودة**: Next.js 15 وNestJS وPostgreSQL (مع PGlite للتشغيل المحلي)، واجهة عربية/إنجليزية كاملة بدعم RTL، اختبارات جودة لغوية وإمكانية الوصول.

## ابدأ بسرعة

```
انقر مرتين على start.bat   ثم افتح  http://localhost:3000
```

المستخدمون وكلمات مرورهم من ملف الإكسل `private/users.xlsx` (المستخدمون الخمسة: `tariq` و`theeb` و`dawood` و`ghazi` و`ahmad`).

## الوثائق

| الملف | المحتوى |
|---|---|
| [docs/RUN-LOCAL.md](docs/RUN-LOCAL.md) | المتطلبات والتشغيل على جهازك وجولة سريعة واستكشاف الأخطاء |
| [docs/DEPLOY.md](docs/DEPLOY.md) | رفع التطبيق على استضافة (Docker وVPS ومنصات مُدارة) |
| [docs/SERVICE-CATALOG.md](docs/SERVICE-CATALOG.md) | كتالوج الخدمات ومقارنته بالمرجع المعياري وخطة سد الفجوات |
| [docs/REPOSITORY-GUIDE.md](docs/REPOSITORY-GUIDE.md) | شرح المستودع ومصطلحاته وسير العمل بلغة بسيطة |
| [docs/DATA-QUALITY.md](docs/DATA-QUALITY.md) | حالة بيانات المستودع وكيف تُبنى من هيكل جهة حقيقية |
| [docs/RENAME-NOTES.md](docs/RENAME-NOTES.md) | تغيير الاسم إلى بُنيان وما يلزم على Render |
| [docs/FEATURES.md](docs/FEATURES.md) | فهرس إلى وثائق المميزات |
| [docs/CHECKLIST.md](docs/CHECKLIST.md) | قائمة التحقق: حالة كل بند وكيف تم التحقق منه |
| [docs/ANALYSIS.md](docs/ANALYSIS.md) | ما استُخرج من المنصة الأصلية وما استُنتج |
| [docs/AUDIT-CHAIN.md](docs/AUDIT-CHAIN.md) | سجل التدقيق المتسلسل: ما هو، وهل هو بلوك تشين، وقيمته وحدوده |

## هيكل المشروع

```
Bunyan/
├─ apps/
│  ├─ api/            الواجهة البرمجية (NestJS + TypeScript): الدخول، الحوكمة، النموذج الوصفي، التدقيق، النسخ الاحتياطي
│  └─ web/            واجهة الويب (Next.js 15 + React): الصفحات والوسيط الذي يحفظ الجلسة في كوكي محمي
├─ libs/metamodel/    المكتبة المشتركة: الكتالوجات (55/130/67/45) والتحقق والترتيب وسير العمل والصلاحيات والتحليلات
├─ private/users.xlsx ملف المستخدمين (خارج المسارات العامة)
├─ scripts/           التشغيل (start.mjs) والاختبارات (الجودة اللغوية، دخول المستخدمين، الرحلات، إمكانية الوصول)
├─ docs/              الوثائق
├─ Dockerfile, docker-compose.yml, Caddyfile, .env.example   ملفات الاستضافة
└─ start.bat          تشغيل بنقرة مزدوجة على Windows
```

## الاختبارات

```bash
npm test               # 125 اختباراً + الجودة اللغوية (28,737 فحصاً)
npm run test:e2e       # (التطبيق شغّال) دخول المستخدمين الخمسة عبر الواجهة
npm run test:ui        # (التطبيق شغّال) رحلات المستخدم في متصفح حقيقي
npm run test:a11y      # (التطبيق شغّال) إمكانية الوصول لـ 26 صفحة بلغتين
```

---

**English summary.** Bunyan replica scoped to the four points in `ATLAS_Part1_Selected_Points.pptx` (metamodel, governance and workflow, security and data isolation, architecture and quality).
Run on Windows with `start.bat` (Node.js 20+; embedded PostgreSQL, nothing else to install) and open http://localhost:3000. Users come from `private/users.xlsx`.
See `docs/` for run, deploy, features and the verified checklist.
