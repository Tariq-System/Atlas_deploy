'use client';
import Link from 'next/link';
import { PageHead } from '@/components/ui';
import { useI18n } from '@/i18n';

type Bi = { ar: string; en: string };

const TERMS: { term: Bi; meaning: Bi; example: Bi }[] = [
  { term: { ar: 'العنصر (Object)', en: 'Object' }, meaning: { ar: 'بطاقة واحدة لشيء حقيقي في الجهة: نظام، عملية، قدرة، خادم، هدف…', en: 'One card for one real thing in the organisation: a system, process, capability, server, goal…' }, example: { ar: 'نظام الفوترة الأساسي', en: 'Billing core system' } },
  { term: { ar: 'النوع (Type)', en: 'Type' }, meaning: { ar: 'تصنيف العنصر. النوع يحدد الخصائص المطلوبة والعلاقات المسموحة.', en: 'The kind of an object. The type decides which attributes it has and which relationships are allowed.' }, example: { ar: 'مكوّن تطبيقي', en: 'Application component' } },
  { term: { ar: 'العلاقة (Relationship)', en: 'Relationship' }, meaning: { ar: 'خط بين عنصرين له اتجاه ومعنى (يخدم، يحقق، يتدفق إلى…).', en: 'A directed, meaningful line between two objects (serves, realises, flows to…).' }, example: { ar: 'نظام الفوترة ← يحقق ← خدمة إصدار الفواتير', en: 'Billing core system → realises → Invoice issuing service' } },
  { term: { ar: 'الخصائص (Attributes)', en: 'Attributes' }, meaning: { ar: 'حقول تصف العنصر: المالك، دورة الحياة، الأهمية، التكلفة السنوية…', en: 'Fields that describe an object: owner, lifecycle, criticality, annual cost…' }, example: { ar: 'المالك: تقنية المالية', en: 'Owner: Finance IT' } },
  { term: { ar: 'الطبقة (Layer)', en: 'Layer' }, meaning: { ar: 'مجموعة أنواع متقاربة، ولكل طبقة لون: الدوافع، الاستراتيجية، الأعمال، التطبيقات، التقنية، المادية، التنفيذ.', en: 'A group of related types, each with its own colour: motivation, strategy, business, application, technology, physical, implementation.' }, example: { ar: 'التطبيقات', en: 'Application' } },
  { term: { ar: 'دورة الحياة', en: 'Lifecycle' }, meaning: { ar: 'أين العنصر من عمره: مخطط له، قيد التشغيل، قيد الإيقاف، متقاعد.', en: 'Where the object is in its life: planned, active, phasing out, retired.' }, example: { ar: 'قيد الإيقاف التدريجي', en: 'Phasing out' } },
  { term: { ar: 'النموذج الوصفي (Metamodel)', en: 'Metamodel' }, meaning: { ar: 'قواعد «اللغة»: ما الأنواع الموجودة وأي علاقة تجوز بين أي نوعين. هو ما يمنع الفوضى.', en: 'The rules of the language: which types exist and which relation is valid between which types. It prevents mess.' }, example: { ar: 'العملية لا «تستضيف» الخادم', en: 'A process cannot "host" a server' } },
  { term: { ar: 'المنظور (Viewpoint)', en: 'Viewpoint' }, meaning: { ar: 'طريقة لعرض جزء من المستودع لجمهور معين (مثلاً: التطبيقات وتكاملاتها).', en: 'A way to show part of the repository to a given audience (for example applications and integrations).' }, example: { ar: 'تعاون التطبيقات', en: 'Application cooperation' } },
  { term: { ar: 'مجموعة التغييرات', en: 'Change set' }, meaning: { ar: 'حزمة تعديلات تُراجَع وتُعتمد معاً قبل أن تدخل المستودع.', en: 'A bundle of edits reviewed and approved together before they enter the repository.' }, example: { ar: 'إضافة محرك الاحتيال وربطه بمركز المدفوعات', en: 'Add the fraud engine and link it to the payment hub' } },
  { term: { ar: 'النوع المحكوم', en: 'Governed type' }, meaning: { ar: 'نوع يلزم أن يمر أي تعديل عليه بمجموعة تغييرات (تحدده السياسة).', en: 'A type whose edits must go through a change set (set by the policy).' }, example: { ar: 'مكوّن تطبيقي، عملية أعمال، قدرة', en: 'Application component, business process, capability' } },
  { term: { ar: 'التقاعد (Retire)', en: 'Retire' }, meaning: { ar: 'العنصر لا يُمحى بل يُوسَم «متقاعد»، فيبقى تاريخه وعلاقاته للتدقيق.', en: 'An object is not erased but marked retired, so its history and links remain for audit.' }, example: { ar: 'نظام قديم أُوقف', en: 'A switched-off legacy system' } },
];

const LAYERS: { key: string; name: Bi; examples: Bi }[] = [
  { key: 'motivation', name: { ar: 'الدوافع', en: 'Motivation' }, examples: { ar: 'هدف، مبدأ، متطلب، صاحب مصلحة', en: 'Goal, principle, requirement, stakeholder' } },
  { key: 'strategy', name: { ar: 'الاستراتيجية', en: 'Strategy' }, examples: { ar: 'قدرة، سلسلة قيمة، مسار عمل', en: 'Capability, value stream, course of action' } },
  { key: 'business', name: { ar: 'الأعمال', en: 'Business' }, examples: { ar: 'وحدة تنظيمية، دور، عملية، خدمة أعمال', en: 'Organisation unit, role, process, business service' } },
  { key: 'application', name: { ar: 'التطبيقات', en: 'Application' }, examples: { ar: 'مكوّن تطبيقي، خدمة، واجهة تكامل، كيان بيانات', en: 'Application component, service, interface, data object' } },
  { key: 'technology', name: { ar: 'التقنية', en: 'Technology' }, examples: { ar: 'خادم، برمجية نظام، شبكة، خدمة تقنية', en: 'Node, system software, network, technology service' } },
  { key: 'physical', name: { ar: 'المادية', en: 'Physical' }, examples: { ar: 'معدّات، منشأة', en: 'Equipment, facility' } },
  { key: 'implementation', name: { ar: 'التنفيذ', en: 'Implementation' }, examples: { ar: 'حزمة عمل، مرحلة، فجوة', en: 'Work package, plateau, gap' } },
];

const CHAIN: { layer: string; name: Bi; type: Bi }[] = [
  { layer: 'motivation', name: { ar: 'تقديم جميع الخدمات رقمياً', en: 'Deliver all services digitally' }, type: { ar: 'هدف', en: 'Goal' } },
  { layer: 'strategy', name: { ar: 'الفوترة وإصدار الفواتير', en: 'Billing and invoicing' }, type: { ar: 'قدرة', en: 'Capability' } },
  { layer: 'business', name: { ar: 'إصدار الفاتورة', en: 'Issue invoice' }, type: { ar: 'عملية أعمال', en: 'Business process' } },
  { layer: 'application', name: { ar: 'نظام الفوترة الأساسي', en: 'Billing core system' }, type: { ar: 'مكوّن تطبيقي', en: 'Application component' } },
  { layer: 'technology', name: { ar: 'خادم قاعدة البيانات', en: 'db-server-01' }, type: { ar: 'عقدة', en: 'Node' } },
];

const ADD_STEPS: Bi[] = [
  { ar: 'افتح «المستودع» وابحث أولاً: قد يكون العنصر موجوداً (تجنب التكرار).', en: 'Open the repository and search first: the object may already exist (avoid duplicates).' },
  { ar: 'اضغط «عنصر جديد» واختر النوع الأقرب لمعنى الشيء.', en: 'Press New object and choose the type closest to what the thing is.' },
  { ar: 'اكتب الاسم بالعربية والإنجليزية، ثم المالك ودورة الحياة والأهمية.', en: 'Enter the name in Arabic and English, then owner, lifecycle and criticality.' },
  { ar: 'احفظ. إن كان النوع محكوماً سيفتح النظام «مجموعة تغييرات» بدل الحفظ المباشر.', en: 'Save. If the type is governed the system opens a change set instead of saving directly.' },
  { ar: 'افتح العنصر الجديد واضغط «علاقة» لربطه بما حوله. عنصر بلا علاقات لا فائدة منه في التحليل.', en: 'Open the new object and press Relationship to link it to its surroundings. An unlinked object is of no use for analysis.' },
];

const FLOW: { who: Bi; what: Bi }[] = [
  { who: { ar: 'مساهم / معماري', en: 'Contributor / architect' }, what: { ar: 'يُنشئ مجموعة تغييرات ويضيف عناصرها ويرسلها', en: 'Creates the change set, adds items and submits' } },
  { who: { ar: 'مراجع (شخص آخر)', en: 'Reviewer (another person)' }, what: { ar: 'يعتمد أو يعيد أو يرفض مع سبب', en: 'Approves, returns or rejects with a reason' } },
  { who: { ar: 'مدير / معماري', en: 'Administrator / architect' }, what: { ar: 'يطبّقها فتدخل المستودع', en: 'Applies it, so it enters the repository' } },
  { who: { ar: 'النظام', en: 'The system' }, what: { ar: 'يسجل كل خطوة في سجل التدقيق المتسلسل', en: 'Records every step in the chained audit log' } },
];

const RULES: Bi[] = [
  { ar: 'لكل عنصر مالك. عنصر بلا مالك يظهر في استبيان جودة البيانات.', en: 'Every object has an owner. An object without owner shows in the data quality questionnaire.' },
  { ar: 'لا تحذف: غيّر دورة الحياة إلى «متقاعد» ليبقى التاريخ.', en: 'Do not delete: set lifecycle to retired so history stays.' },
  { ar: 'اربط ثم اترك: كل عنصر يُربط بعنصر واحد على الأقل في طبقته أو الطبقة المجاورة.', en: 'Link before you leave: every object connects to at least one in its own or the neighbouring layer.' },
  { ar: 'سمِّ بمعنى الشيء لا باسم الفريق أو المشروع المؤقت.', en: 'Name it for what it is, not for a team or a temporary project.' },
  { ar: 'التغيير الكبير في مجموعة تغييرات واحدة بعنوان واضح، لا عشرات التعديلات المتفرقة.', en: 'Group a big change in one change set with a clear title, not dozens of scattered edits.' },
];

export default function GuidePage() {
  const { t, locale } = useI18n();
  const bi = (v: Bi) => (locale === 'ar' ? v.ar : v.en);

  return (
    <>
      <PageHead eyebrow={t('guide.eyebrow')} title={t('guide.title')} lede={t('guide.lede')} />

      <section className="section" aria-labelledby="g1">
        <h2 id="g1">{t('guide.what')}</h2>
        <p>{t('guide.whatBody')}</p>
        <p>{t('guide.whatBody2')}</p>
      </section>

      <section className="section" aria-labelledby="g2">
        <h2 id="g2">{t('guide.chain')}</h2>
        <p>{t('guide.chainBody')}</p>
        <ol className="chain">
          {CHAIN.map((c, i) => (
            <li key={i} className="chain-node" data-layer={c.layer}>
              <small>{bi(c.type)}</small>
              <strong>{bi(c.name)}</strong>
            </li>
          ))}
        </ol>
        <p className="small muted">{t('guide.chainNote')}</p>
      </section>

      <section className="section" aria-labelledby="g3">
        <h2 id="g3">{t('guide.terms')}</h2>
        <div className="bunyan-surface">
          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">{t('guide.terms')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('guide.col.term')}</th>
                  <th scope="col">{t('guide.col.meaning')}</th>
                  <th scope="col">{t('guide.col.example')}</th>
                </tr>
              </thead>
              <tbody>
                {TERMS.map((x, i) => (
                  <tr key={i}>
                    <th scope="row">{bi(x.term)}</th>
                    <td>{bi(x.meaning)}</td>
                    <td>{bi(x.example)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="g4">
        <h2 id="g4">{t('guide.layers')}</h2>
        <div className="layer-grid">
          {LAYERS.map((l) => (
            <div key={l.key} className="layer-card" data-layer={l.key}>
              <strong>{bi(l.name)}</strong>
              <span>{bi(l.examples)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="g5">
        <h2 id="g5">{t('guide.add')}</h2>
        <ol className="svc-steps">
          {ADD_STEPS.map((s, i) => (
            <li key={i}>{bi(s)}</li>
          ))}
        </ol>
        <p>
          <Link className="bunyan-btn" data-variant="primary" href="/repository">
            {t('guide.openRepo')}
          </Link>
        </p>
      </section>

      <section className="section" aria-labelledby="g6">
        <h2 id="g6">{t('guide.flow')}</h2>
        <p>{t('guide.flowBody')}</p>
        <ol className="flow-steps">
          {FLOW.map((f, i) => (
            <li key={i}>
              <strong>{bi(f.who)}</strong>
              <span>{bi(f.what)}</span>
            </li>
          ))}
        </ol>
        <p className="small muted">{t('guide.flowNote')}</p>
      </section>

      <section className="section" aria-labelledby="g7">
        <h2 id="g7">{t('guide.rules')}</h2>
        <ul className="svc-steps">
          {RULES.map((r, i) => (
            <li key={i}>{bi(r)}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
