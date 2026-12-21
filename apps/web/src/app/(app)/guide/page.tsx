'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/ui';
import { useI18n } from '@/i18n';
import { Collapsible } from '@/components/Collapsible';
import { GuideExplainers } from '@/components/GuideExplainers';

type Bi = { ar: string; en: string };

const TERMS: { term: Bi; meaning: Bi; example: Bi }[] = [
  { term: { ar: 'العنصر (Object)', en: 'Object' }, meaning: { ar: 'بطاقة واحدة لشيء حقيقي في الجهة: نظام، عملية، قدرة، خادم، هدف…', en: 'One card for one real thing in the organisation: a system, process, capability, server, goal…' }, example: { ar: 'نظام الفوترة الأساسي', en: 'Billing core system' } },
  { term: { ar: 'النوع (Type)', en: 'Type' }, meaning: { ar: 'تصنيف العنصر. النوع يحدد الخصائص المطلوبة والعلاقات المسموحة.', en: 'The kind of an object. The type decides which attributes it has and which relationships are allowed.' }, example: { ar: 'مكوّن تطبيقي', en: 'Application component' } },
  { term: { ar: 'العلاقة (Relationship)', en: 'Relationship' }, meaning: { ar: 'خط بين عنصرين له اتجاه ومعنى (يخدم، يحقق، يتدفق إلى…).', en: 'A directed, meaningful line between two objects (serves, realises, flows to…).' }, example: { ar: 'نظام الفوترة ← يحقق ← خدمة إصدار الفواتير', en: 'Billing core system → realises → Invoice issuing service' } },
  { term: { ar: 'الخصائص (Attributes)', en: 'Attributes' }, meaning: { ar: 'حقول تصف العنصر: المالك، دورة الحياة، الأهمية، التكلفة السنوية…', en: 'Fields that describe an object: owner, lifecycle, criticality, annual cost…' }, example: { ar: 'المالك: تقنية المالية', en: 'Owner: Finance IT' } },
  { term: { ar: 'الطبقة (Layer)', en: 'Layer' }, meaning: { ar: 'مجموعة أنواع متقاربة، ولكل طبقة لون: تجربة المستفيدين، الاستراتيجية، الأعمال، التطبيقات، البيانات، التقنية، الأمان.', en: 'A group of related types, each with its own colour: stakeholder experience, strategy, business, application, data, technology, security.' }, example: { ar: 'التطبيقات', en: 'Application' } },
  { term: { ar: 'دورة الحياة', en: 'Lifecycle' }, meaning: { ar: 'أين العنصر من عمره: مخطط له، قيد التشغيل، قيد الإيقاف، متقاعد.', en: 'Where the object is in its life: planned, active, phasing out, retired.' }, example: { ar: 'قيد الإيقاف التدريجي', en: 'Phasing out' } },
  { term: { ar: 'النموذج الوصفي (Metamodel)', en: 'Metamodel' }, meaning: { ar: 'قواعد «اللغة»: ما الأنواع الموجودة وأي علاقة تجوز بين أي نوعين. هو ما يمنع الفوضى.', en: 'The rules of the language: which types exist and which relation is valid between which types. It prevents mess.' }, example: { ar: 'العملية لا «تستضيف» الخادم', en: 'A process cannot "host" a server' } },
  { term: { ar: 'المنظور (Viewpoint)', en: 'Viewpoint' }, meaning: { ar: 'طريقة لعرض جزء من المستودع لجمهور معين (مثلاً: التطبيقات وتكاملاتها).', en: 'A way to show part of the repository to a given audience (for example applications and integrations).' }, example: { ar: 'تعاون التطبيقات', en: 'Application cooperation' } },
  { term: { ar: 'مجموعة التغييرات', en: 'Change set' }, meaning: { ar: 'حزمة تعديلات تُراجَع وتُعتمد معاً قبل أن تدخل المستودع.', en: 'A bundle of edits reviewed and approved together before they enter the repository.' }, example: { ar: 'إضافة محرك الاحتيال وربطه بمركز المدفوعات', en: 'Add the fraud engine and link it to the payment hub' } },
  { term: { ar: 'النوع المحكوم', en: 'Governed type' }, meaning: { ar: 'نوع يلزم أن يمر أي تعديل عليه بمجموعة تغييرات (تحدده السياسة).', en: 'A type whose edits must go through a change set (set by the policy).' }, example: { ar: 'مكوّن تطبيقي، عملية أعمال، قدرة', en: 'Application component, business process, capability' } },
  { term: { ar: 'التقاعد (Retire)', en: 'Retire' }, meaning: { ar: 'العنصر لا يُمحى بل يُوسَم «متقاعد»، فيبقى تاريخه وعلاقاته للتدقيق.', en: 'An object is not erased but marked retired, so its history and links remain for audit.' }, example: { ar: 'نظام قديم أُوقف', en: 'A switched-off legacy system' } },
];

const LAYERS: { key: string; name: Bi; examples: Bi }[] = [
  { key: 'motivation', name: { ar: 'تجربة المستفيدين', en: 'Stakeholder experience' }, examples: { ar: 'رحلة المستفيد، مرحلة الرحلة، صاحب مصلحة، نتيجة، قيمة', en: 'Beneficiary journey, journey stage, stakeholder, outcome, value' } },
  { key: 'strategy', name: { ar: 'الاستراتيجية', en: 'Strategy' }, examples: { ar: 'قدرة، سلسلة قيمة، مسار عمل', en: 'Capability, value stream, course of action' } },
  { key: 'business', name: { ar: 'الأعمال', en: 'Business' }, examples: { ar: 'وحدة تنظيمية، دور، عملية، خدمة أعمال', en: 'Organisation unit, role, process, business service' } },
  { key: 'application', name: { ar: 'التطبيقات', en: 'Application' }, examples: { ar: 'مكوّن تطبيقي، خدمة، واجهة تكامل، كيان بيانات', en: 'Application component, service, interface, data object' } },
  { key: 'data', name: { ar: 'البيانات', en: 'Data' }, examples: { ar: 'كيان بيانات، مخزن بيانات، مجال بيانات', en: 'Data object, data store, data domain' } },
  { key: 'technology', name: { ar: 'التقنية', en: 'Technology' }, examples: { ar: 'خادم، برمجية نظام، شبكة، معدّات، منشأة', en: 'Node, system software, network, equipment, facility' } },
  { key: 'implementation', name: { ar: 'الأمان', en: 'Security' }, examples: { ar: 'تصنيف البيانات، قيد أمني، مبدأ أمني، مخزن بيانات حساس، عقدة', en: 'Data classification, security constraint, security principle, sensitive data store, node' } },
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

/** The sections of the guide, grouped as the navigator shows them. */
const GROUPS: { key: string; items: { id: string; label: string; icon: string }[] }[] = [
  {
    key: 'basics',
    items: [
      { id: 'g1', label: 'guide.what', icon: 'book' },
      { id: 'g2', label: 'guide.chain', icon: 'route' },
      { id: 'g3', label: 'guide.terms', icon: 'list' },
      { id: 'g4', label: 'guide.layers', icon: 'layers' },
    ],
  },
  {
    key: 'practice',
    items: [
      { id: 'g5', label: 'guide.add', icon: 'plus' },
      { id: 'g6', label: 'guide.flow', icon: 'flow' },
      { id: 'g7', label: 'guide.rules', icon: 'check' },
    ],
  },
  {
    key: 'advanced',
    items: [
      { id: 'g8', label: 'guide.nav.diagram', icon: 'diagram' },
      { id: 'g10', label: 'guide.nav.changeSets', icon: 'flow' },
      { id: 'g11', label: 'guide.nav.decisions', icon: 'book' },
      { id: 'g12', label: 'guide.nav.requests', icon: 'task' },
    ],
  },
];

export default function GuidePage() {
  const { t, locale } = useI18n();
  const bi = (v: Bi) => (locale === 'ar' ? v.ar : v.en);
  const [active, setActive] = useState('g1');
  const [q, setQ] = useState('');
  const terms = useMemo(() => TERMS.filter((x) => !q.trim() || `${x.term.ar} ${x.term.en} ${x.meaning.ar} ${x.meaning.en}`.toLowerCase().includes(q.toLowerCase())), [q]);

  // the navigator marks the section being read
  useEffect(() => {
    const ids = GROUPS.flatMap((g) => g.items.map((i) => i.id));
    const timer = setTimeout(() => {
      const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
      const io = new IntersectionObserver(
        (entries) => {
          const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
          if (seen) setActive(seen.target.id);
        },
        { rootMargin: '-15% 0px -70% 0px' },
      );
      els.forEach((el) => io.observe(el));
      (window as any).__guideIo = io;
    }, 400);
    return () => {
      clearTimeout(timer);
      (window as any).__guideIo?.disconnect();
    };
  }, []);

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActive(id);
  };

  return (
    <>
      <section className="guide-hero">
        <div>
          <p className="guide-eyebrow">{t('guide.eyebrow')}</p>
          <h1>{t('guide.title')}</h1>
          <p className="guide-lede">{t('guide.lede')}</p>
          <div className="row">
            <Link className="bunyan-btn" data-variant="primary" href="/repository">
              <Icon name="layers" /> {t('guide.openRepo')}
            </Link>
            <Link className="bunyan-btn" href="/diagrams">
              <Icon name="diagram" /> {t('guide.openDiagrams')}
            </Link>
            <Link className="bunyan-btn" href="/viewpoints">
              <Icon name="grid" /> {t('guide.openViewpoints')}
            </Link>
          </div>
        </div>
        <ol className="guide-path" aria-label={t('guide.pathLabel')}>
          {ADD_STEPS.slice(0, 4).map((st, i) => (
            <li key={i}>
              <span className="guide-path-n">{i + 1}</span>
              <span>{bi(st)}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="guide-shell">
        <nav className="guide-toc" aria-label={t('guide.tocLabel')}>
          {GROUPS.map((g) => (
            <div key={g.key} className="guide-toc-group">
              <p>{t(`guide.group.${g.key}`)}</p>
              <ul>
                {g.items.map((i) => (
                  <li key={i.id}>
                    <a
                      href={`#${i.id}`}
                      className={active === i.id ? 'on' : ''}
                      aria-current={active === i.id ? 'true' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        go(i.id);
                      }}
                    >
                      <Icon name={i.icon} />
                      <span>{t(i.label)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="guide-main">
          <Collapsible boxed id="g1" title={t('guide.what')}>
            <div className="guide-two">
              <p>{t('guide.whatBody')}</p>
              <p>{t('guide.whatBody2')}</p>
            </div>
          </Collapsible>

          <Collapsible boxed id="g2" title={t('guide.chain')}>
            <p>{t('guide.chainBody')}</p>
            <ol className="chain guide-chain">
              {CHAIN.map((c, i) => (
                <li key={i} className="chain-node" data-layer={c.layer}>
                  <small>{bi(c.type)}</small>
                  <strong>{bi(c.name)}</strong>
                </li>
              ))}
            </ol>
            <p className="small muted">{t('guide.chainNote')}</p>
          </Collapsible>

          <Collapsible boxed id="g3" title={t('guide.terms')}>
            <div className="filter-bar" role="search">
              <label className="guide-search">
                <span className="sr-only">{t('common.search')}</span>
                <input className="field" type="search" aria-label={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('guide.searchTerms')} />
              </label>
              <span className="small muted" aria-live="polite">
                {t('mm.countShown', { n: terms.length })}
              </span>
            </div>
            <dl className="guide-terms">
              {terms.map((x, i) => (
                <div key={i} className="guide-term">
                  <dt>{bi(x.term)}</dt>
                  <dd>{bi(x.meaning)}</dd>
                  <dd className="guide-example">
                    <span>{t('guide.col.example')}</span> {bi(x.example)}
                  </dd>
                </div>
              ))}
            </dl>
            {terms.length === 0 ? <p className="muted">{t('common.noResults')}</p> : null}
          </Collapsible>

          <Collapsible boxed id="g4" title={t('guide.layers')}>
            <div className="layer-grid guide-layers">
              {LAYERS.map((l, i) => (
                <div key={l.key} className="layer-card" data-layer={l.key}>
                  <span className="guide-layer-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <strong>{bi(l.name)}</strong>
                  <span>{bi(l.examples)}</span>
                </div>
              ))}
            </div>
          </Collapsible>

          <Collapsible boxed id="g5" title={t('guide.add')}>
            <ol className="guide-steps">
              {ADD_STEPS.map((st, i) => (
                <li key={i}>
                  <span className="guide-step-n">{i + 1}</span>
                  <span>{bi(st)}</span>
                </li>
              ))}
            </ol>
            <p>
              <Link className="bunyan-btn" data-variant="primary" href="/repository">
                {t('guide.openRepo')}
              </Link>
            </p>
          </Collapsible>

          <Collapsible boxed id="g6" title={t('guide.flow')}>
            <p>{t('guide.flowBody')}</p>
            <ol className="guide-timeline">
              {FLOW.map((f, i) => (
                <li key={i}>
                  <span className="guide-dot" aria-hidden="true" />
                  <div>
                    <strong>{bi(f.who)}</strong>
                    <span>{bi(f.what)}</span>
                  </div>
                </li>
              ))}
            </ol>
            <p className="small muted">{t('guide.flowNote')}</p>
          </Collapsible>

          <Collapsible boxed id="g7" title={t('guide.rules')}>
            <ul className="guide-rules">
              {RULES.map((r, i) => (
                <li key={i}>
                  <span className="guide-tick" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                  <span>{bi(r)}</span>
                </li>
              ))}
            </ul>
          </Collapsible>

          <h2 className="guide-adv">{t('guide.group.advanced')}</h2>
          <GuideExplainers />
        </div>
      </div>
    </>
  );
}
