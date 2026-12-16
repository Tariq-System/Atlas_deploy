'use client';
import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { Collapsible } from './Collapsible';
import { useI18n } from '@/i18n';

type Bi = { ar: string; en: string };
type Step = { who?: Bi; title: Bi; body: Bi };

/** A row of states (boxes joined by arrows) read from the real workflows of the platform. */
function StateStrip({ states }: { states: Bi[] }) {
  const { locale } = useI18n();
  return (
    <ol className="chain" aria-label="states">
      {states.map((s, i) => (
        <li key={i} className="chain-node">
          <strong>{locale === 'ar' ? s.ar : s.en}</strong>
        </li>
      ))}
    </ol>
  );
}

function Steps({ items }: { items: Step[] }) {
  const { locale } = useI18n();
  const pick = (v: Bi) => (locale === 'ar' ? v.ar : v.en);
  return (
    <ol className="flow-steps">
      {items.map((s, i) => (
        <li key={i}>
          <strong>{s.who ? `${pick(s.who)} — ${pick(s.title)}` : pick(s.title)}</strong>
          <span>{pick(s.body)}</span>
        </li>
      ))}
    </ol>
  );
}

function Para({ ar, en }: Bi) {
  const { locale } = useI18n();
  return <p>{locale === 'ar' ? ar : en}</p>;
}

function Note({ ar, en }: Bi) {
  const { locale } = useI18n();
  return <p className="small muted">{locale === 'ar' ? ar : en}</p>;
}

function Bullets({ items }: { items: Bi[] }) {
  const { locale } = useI18n();
  return (
    <ul className="svc-steps">
      {items.map((x, i) => (
        <li key={i}>{locale === 'ar' ? x.ar : x.en}</li>
      ))}
    </ul>
  );
}

function Title({ ar, en }: Bi): ReactNode {
  return <TitleText ar={ar} en={en} />;
}
function TitleText({ ar, en }: Bi) {
  const { locale } = useI18n();
  return <>{locale === 'ar' ? ar : en}</>;
}

// ----------------------------------------------------------------------------------------------------------------------------- 1. diagrams
const DIAGRAM_STEPS: Step[] = [
  { title: { ar: 'أنشئ المخطط', en: 'Create the diagram' }, body: { ar: 'افتح «المخططات» ثم «مخطط جديد»، واكتب الاسم، واختر المنظور إن أردت (المنظور يصف الغرض فقط ولا يضيف عناصر).', en: 'Open Diagrams, press New diagram, enter the name and, if you wish, a viewpoint (the viewpoint only states the purpose; it adds no objects).' } },
  { title: { ar: 'يُفتح فارغاً عمداً', en: 'It opens empty on purpose' }, body: { ar: 'المخطط ليس نسخة من العناصر بل «عرض» لعناصر موجودة في المستودع. لذلك يبدأ بلوحة بيضاء، وله رابط خاص به (…/diagrams/رقم) يظهر في قائمة المخططات ويمكن مشاركته لمن يملك صلاحية الدخول.', en: 'A diagram is not a copy of objects but a view of objects that already live in the repository. So it starts as a blank canvas, with its own link (…/diagrams/id) that appears in the list and can be shared with people who may sign in.' } },
  { title: { ar: 'أضف كائنات', en: 'Add objects' }, body: { ar: 'من اللوحة الجانبية «أضف كائنات» ابحث بالاسم واضغط لإضافة العنصر إلى اللوحة. إن لم يوجد العنصر فأنشئه أولاً من «المستودع» ثم عد إلى المخطط.', en: 'In the side panel Add objects, search by name and press to place the object on the canvas. If the object does not exist, create it first in the Repository, then come back.' } },
  { title: { ar: 'ارسم العلاقات', en: 'Draw relationships' }, body: { ar: 'اسحب من نقطة عنصر إلى عنصر آخر. يتحقق النموذج الوصفي أن العلاقة مسموحة بين النوعين وإلا لا تُنشأ. وإن كان النوع محكوماً بالسياسة فتدخل العلاقة مجموعة تغييرات وتظهر بخط برتقالي متقطع حتى تُعتمد.', en: 'Drag from one object’s handle to another. The metamodel checks that the relation is allowed between the two types, otherwise it is not created. If the type is governed by the policy, the relation goes into a change set and shows as a dashed orange line until approved.' } },
  { title: { ar: 'نسّق وصمّم', en: 'Arrange and design' }, body: { ar: '«ترتيب تلقائي» (من الأعلى إلى الأسفل أو من اليسار إلى اليمين) و«ملاءمة الشاشة»، أو اسحب العناصر بيدك. عند اختيار عنصر تضيء العناصر المتصلة به وتخفت البقية.', en: 'Use Auto layout (top-down or left-to-right) and Fit, or drag objects by hand. Selecting an object lights its neighbours and dims the rest.' } },
  { title: { ar: 'احفظ', en: 'Save' }, body: { ar: 'كل حفظ يصنع إصداراً جديداً، ومن «سجل الإصدارات» تستعيد أي إصدار سابق (يُحفظ كإصدار جديد ولا يُمحى شيء).', en: 'Every save makes a new version; from Version history you can restore any earlier one (it is saved as a new version, nothing is erased).' } },
];

// ----------------------------------------------------------------------------------------------------------------------------- 4. change sets
const CHANGESET_FLOW: Step[] = [
  { who: { ar: 'المستخدم', en: 'The user' }, title: { ar: 'يعدّل شيئاً في المستودع', en: 'edits something in the repository' }, body: { ar: 'يضيف عنصراً أو يعدّله أو يتقاعد به أو يربطه. النظام يقرأ «السياسة» (صفحة سياسة الحوكمة) ليعرف: هل نوع هذا العنصر محكوم؟', en: 'Adds, edits, retires or links an object. The system reads the Policy (Governance policy page) to learn whether the object’s type is governed.' } },
  { who: { ar: 'النظام', en: 'The system' }, title: { ar: 'يفرّق بين طريقين', en: 'chooses one of two paths' }, body: { ar: 'نوع غير محكوم: يُطبَّق التعديل فوراً ويُسجَّل في التدقيق. نوع محكوم: لا يمسّ المستودع، بل يُنشأ بنداً داخل «مجموعة تغييرات» (تلقائياً بنداً واحداً، أو مجموعة يبنيها المستخدم بعدة بنود حتى 200).', en: 'Type not governed: the edit is applied at once and logged. Type governed: the repository is not touched; the edit becomes an item inside a change set (automatically one item, or a set the user builds with up to 200 items).' } },
  { who: { ar: 'النظام', en: 'The system' }, title: { ar: 'يتحقق قبل أن يصل إلى المراجع', en: 'validates before a reviewer sees it' }, body: { ar: 'كل بند يُفحص أمام النموذج الوصفي (الأنواع والخصائص والعلاقات المسموحة). البند الخاطئ يُرفض من البداية فلا يضيّع وقت المراجع. ويحفظ البند رقم إصدار العنصر الذي بُني عليه.', en: 'Each item is checked against the metamodel (types, attributes, allowed relations). A wrong item is refused at once so reviewers do not waste time. The item also keeps the version of the object it was based on.' } },
  { who: { ar: 'المؤلف', en: 'The author' }, title: { ar: 'يرسل للمراجعة', en: 'submits for review' }, body: { ar: 'لا تُرسل مجموعة فارغة. يتغير الوضع إلى «قيد المراجعة» وتصل إشعارات إلى المعتمدين (الأدوار التي تحددها السياسة)، وتظهر في صفحة «اعتماداتي».', en: 'An empty set cannot be submitted. The status becomes In review, approvers (the roles named in the policy) are notified and it shows in My approvals.' } },
  { who: { ar: 'المراجع', en: 'The reviewer' }, title: { ar: 'يعتمد أو يعيد أو يرفض', en: 'approves, returns or rejects' }, body: { ar: 'يجب أن يكون شخصاً آخر غير المؤلف (الفصل بين المهام) ما لم تسمح السياسة. الإعادة والرفض يتطلبان تعليقاً. الإعادة ترجع المسودة للمؤلف ليعدّلها.', en: 'It must be someone other than the author (separation of duties) unless the policy allows it. Returning and rejecting need a comment. Returning sends the draft back to the author.' } },
  { who: { ar: 'المعتمد', en: 'The approver' }, title: { ar: 'يطبّق', en: 'applies' }, body: { ar: 'عند التطبيق تُنفَّذ كل البنود معاً في معاملة واحدة: إن فشل بند واحد (مثلاً تغيّر العنصر بعد بناء البند فلا يطابق رقم الإصدار) لا يُطبَّق شيء ويظهر سبب الفشل. وإن نجحت دخل كل شيء المستودع دفعة واحدة.', en: 'On apply, all items run together in one transaction: if one fails (for example the object changed after the item was built, so the version no longer matches) nothing is applied and the reason is shown. If all succeed, everything enters the repository at once.' } },
  { who: { ar: 'النظام', en: 'The system' }, title: { ar: 'يوثّق', en: 'records' }, body: { ar: 'كل خطوة تُكتب في سجل الأحداث الخاص بالمجموعة (يظهر على صفحتها بالتسلسل الزمني) وفي سجل التدقيق المتسلسل غير القابل للتعديل، مع إشعار للمؤلف بالنتيجة.', en: 'Every step is written to the change set’s own timeline (shown on its page) and to the chained, tamper-evident audit log, with a notification to the author about the outcome.' } },
];

// ----------------------------------------------------------------------------------------------------------------------------- 5. decisions
const DECISION_LAYERS: Bi[] = [
  { ar: 'سجل مكتوب لا يُمحى: لماذا اخترنا هذا الحل دون غيره؟ ومن اعتمده ومتى؟ فبعد سنة يعرف من يأتي بعدنا السبب لا النتيجة فقط.', en: 'A written record that is never erased: why we chose this solution and not another, who approved it and when. A year later, whoever comes next knows the reason, not only the outcome.' },
  { ar: 'لا يُقبل القرار للمراجعة إلا مكتملاً: السياق، وخيارين على الأقل، والمفاضلة بينهما، والمبررات، والعواقب، والخصائص المعمارية المتأثرة، والعناصر التي يمسّها، ومرحلة TOGAF، وتاريخ لإعادة النظر. ويحذّر النظام من العبارات المطلقة مثل «الأفضل» و«الوحيد» و«مضمون».', en: 'A decision is accepted for review only when complete: context, at least two options, the trade-offs, rationale, consequences, the architecture characteristics affected, the elements it touches, the TOGAF phase and a revisit date. The system warns about absolute wording such as “best”, “only” or “guaranteed”.' },
  { ar: 'المقارنة الموزونة (اختيارية، وإلزامية للقرار الهيكلي): معايير بأوزان مجموعها 1 ودرجات 1 إلى 5 لكل خيار، ثم يختبر النظام هل يبقى الفائز نفسه لو تغير وزن أي معيار بنسبة 20٪. إن انقلب الفائز فالقرار «حساس» ويُنبَّه إليه.', en: 'Weighted comparison (optional, mandatory for a structural decision): criteria with weights adding to 1 and scores 1 to 5 per option; the system then tests whether the winner survives a 20% shift of any weight. If it flips, the decision is flagged as sensitive.' },
];
const DECISION_FLOW: Bi[] = [
  { ar: 'مسودة', en: 'Draft' },
  { ar: 'قيد المراجعة', en: 'In review' },
  { ar: 'معتمد', en: 'Approved' },
  { ar: 'منفَّذ', en: 'Implemented' },
  { ar: 'متحقَّق منه', en: 'Verified' },
];
const DECISION_EFFECTS: Bi[] = [
  { ar: 'على المنصة: كل قرار يُربط بعناصر المستودع التي يمسّها، فتجد في صفحة أي عنصر «ما الذي تقرر بشأنه ولماذا». ولا يمكن حذف عنصر مرتبط بقرار (يُتقاعد فقط) حتى يبقى التاريخ سليماً.', en: 'On the platform: every decision is linked to the repository elements it touches, so any element’s page shows what was decided about it and why. An element referred to by a decision cannot be deleted (only retired), so history stays intact.' },
  { ar: 'على الاعتماد: القرار العادي يحتاج اعتماداً واحداً والقرار الهيكلي (حدود النظم أو ملكية البيانات أو عقد أو تقنية أساسية) يحتاج اعتمادين من شخصين مختلفين، ولا يعتمد المؤلف قراره بنفسه. الإعادة تمسح الاعتمادات السابقة.', en: 'On approval: an ordinary decision needs one approval; a structural one (system boundaries, data ownership, a contract, a core technology) needs two from different people, and an author never approves their own decision. Returning clears earlier approvals.' },
  { ar: 'على الأنظمة التي تُضاف: لا يمنع النظام آلياً إضافة نظام يخالف قراراً معتمداً، لكنه يضع القرارات المتصلة بكل عنصر أمام كل من يفتح صفحته ويراجع تغييراً عليه. فيرى المراجع القرار القائم قبل أن يعتمد، ومن أراد مخالفته يكتب قراراً جديداً يحلّ محله. والقرار القديم لا يُحذف بل يصير «محلولاً محله» (Superseded) في سلسلة تُقرأ بالاتجاهين.', en: 'On systems that are added: the system does not automatically block a system that contradicts an approved decision, but it puts the decisions linked to each element in front of anyone who opens its page or reviews a change to it. So the reviewer sees the standing decision before approving, and whoever wants to go against it writes a new decision that replaces it. The old decision is never deleted; it becomes Superseded, in a chain readable both ways.' },
  { ar: 'على الزمن: عند حلول تاريخ إعادة النظر يرسل النظام تنبيهاً مرة واحدة للمؤلف والمراجعين، فلا يبقى قرار قديم دون مراجعة.', en: 'Over time: when the revisit date arrives the system alerts the author and reviewers once, so no decision stays unreviewed.' },
];

// ----------------------------------------------------------------------------------------------------------------------------- 6. workflow
const REQUEST_FLOW: Step[] = [
  { who: { ar: 'مدير الإدارة أو من فوّضه', en: 'Department manager or delegate' }, title: { ar: 'يقدّم طلب مشروع', en: 'files a project request' }, body: { ar: 'من صفحة الإدارة: العنوان والوصف والمبلغ والمدة وسنة البداية. المبلغ يوزَّع بالتساوي على السنوات المالية. الطلب المكرر (نفس العنوان) يُمنع من البداية.', en: 'From the department page: title, description, amount, duration and start year. The amount is split equally over fiscal years. A repeated request (same title) is blocked at once.' } },
  { who: { ar: 'النظام (بالكود)', en: 'The system (code)' }, title: { ar: 'يفحص الميزانية', en: 'checks the budget' }, body: { ar: 'إن تجاوزت دفعة أي سنة ما تبقى من ميزانيتها يُرفض الطلب فوراً بسبب «تجاوز الميزانية» ولا يصل إلى الذكاء الاصطناعي.', en: 'If any year’s payment exceeds what is left of that year’s budget, the request is rejected at once as over budget and never reaches the AI.' } },
  { who: { ar: 'الذكاء الاصطناعي', en: 'The AI' }, title: { ar: 'يقرر في ثوانٍ', en: 'decides within seconds' }, body: { ar: 'يقارن الطلب بوصف الإدارة واتجاهاتها وضوابطها، وبمجالات الإدارات الأخرى، وبالمشاريع القائمة في كل الإدارات. يرفض عند عدم الملاءمة، أو إن كان من اختصاص إدارة أخرى، أو إن كان مكرراً أو متداخلاً مع مشروع قائم، ويكتب السبب (حتى 100 كلمة). وإن تعذر الاتصال بالنموذج يُحوَّل الطلب إلى المستشار.', en: 'It compares the request with the department’s description, directions and rules, with the other departments’ fields of work, and with the projects that already exist in every department. It rejects a request that does not fit, belongs to another department, or repeats or overlaps an existing project, and writes the reason (up to 100 words). If the model is unreachable the request goes to the advisor.' } },
  { who: { ar: 'مدير الإدارة', en: 'The manager' }, title: { ar: 'يستلم النتيجة', en: 'gets the result' }, body: { ar: 'معتمد: يُخصم المبلغ من ميزانية كل سنة ويظهر المشروع للتتبع والصرف. مرفوض: يصل إشعار بالسبب ويظهر تنبيه في أعلى الصفحات، وللإدارة أن تطلب استشارة أو تقدّم طلباً جديداً يشير إلى القديم.', en: 'Approved: the amount is deducted from each year’s budget and the project appears for tracking and spending. Rejected: a notification with the reason arrives and a banner shows at the top of pages; the department may ask for a consultation or file a new request that points to the old one.' } },
  { who: { ar: 'المستشار (مهندس البنية)', en: 'Advisor (enterprise architect)' }, title: { ar: 'يحسم الاستشارة', en: 'settles the consultation' }, body: { ar: 'اعتماد (بشرط بقاء الميزانية)، أو طلب إيضاح فيرد مدير الإدارة ويعود الطلب إليه، أو رفض نهائي لا يُعاد فتحه. لا يقرر المستشار في طلب قدّمه بنفسه.', en: 'Approve (budget permitting), ask for clarification (the manager answers and it returns to the advisor), or reject for good, which cannot be reopened. An advisor never decides a request they filed themselves.' } },
];
const REQUEST_STATES: Bi[] = [
  { ar: 'تقديم الطلب', en: 'Submitted' },
  { ar: 'فحص الميزانية', en: 'Budget check' },
  { ar: 'قرار الذكاء الاصطناعي', en: 'AI decision' },
  { ar: 'معتمد / مرفوض', en: 'Approved / rejected' },
  { ar: 'استشارة', en: 'Consultation' },
  { ar: 'اعتماد / رفض نهائي', en: 'Approved / final rejection' },
];
const CS_STATES: Bi[] = [
  { ar: 'مسودة', en: 'Draft' },
  { ar: 'قيد المراجعة', en: 'In review' },
  { ar: 'معتمد', en: 'Approved' },
  { ar: 'مطبّق', en: 'Applied' },
];
const TRACKING: Bi[] = [
  { ar: 'صفحة الطلب أو المجموعة نفسها: سجل زمني بكل خطوة، ومن فعلها، ومتى، وبأي تعليق.', en: 'The request or change set page itself: a timeline of every step, who took it, when and with what comment.' },
  { ar: '«اعتماداتي»: ما ينتظر قرارك، وما انتهى ممن شاركت فيه.', en: 'My approvals: what waits for your decision and what finished among the items you took part in.' },
  { ar: 'الإشعارات (الجرس) والتنبيه في أعلى الصفحات: يصلان لصاحب الدور التالي عند كل انتقال.', en: 'Notifications (the bell) and the banner at the top of pages: they reach the owner of the next step at every transition.' },
  { ar: 'سجل التدقيق (للمسؤول والمدقق): سلسلة مترابطة بالتجزئة لا يمكن تعديلها دون اكتشاف، وفيها حتى محاولات الاعتماد المرفوضة.', en: 'The audit log (administrator and auditor): a hash-chained series that cannot be altered unnoticed, including refused approval attempts.' },
  { ar: '«سير العمل» (في الحوكمة): تعريفات المسارات المتاحة بحالاتها وانتقالاتها ومن يملك كل انتقال، لمن يريد رؤية القاعدة قبل التطبيق.', en: 'Workflows (under Governance): the available paths with their states, transitions and who may take each one, for anyone who wants to see the rule before using it.' },
];

export function GuideExplainers() {
  const { locale } = useI18n();
  const ar = locale === 'ar';
  // a link such as /guide#g12 lands on its section (the sections are drawn after the page loads, so the browser cannot do it alone)
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!/^g\d+$/.test(id)) return;
    const timer = setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 250);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <Collapsible id="g8" title={<Title ar="كيف أنشئ مخططاً جديداً وأصمّمه؟" en="How do I create and design a new diagram?" />}>
        <Steps items={DIAGRAM_STEPS} />
        <p>
          <Link className="bunyan-btn" data-variant="primary" href="/diagrams">
            {ar ? 'افتح المخططات' : 'Open diagrams'}
          </Link>
        </p>
      </Collapsible>

      <Collapsible id="g10" title={<Title ar="مجموعة التغييرات: كيف يتعامل معها النظام، ومن أين يقرأ، وما أثرها؟" en="Change sets: how the system handles them, what it reads, and their effect" />}>
        <Para
          ar="مجموعة التغييرات حزمة تعديلات على المستودع (إضافة عنصر أو تعديله أو تقاعده أو ربطه) تُراجَع وتُعتمد معاً قبل أن تمسّ المستودع. أثرها الأساسي أن المستودع لا يتغير إلا بعد موافقة مستقلة، وأن لكل تغيير صاحباً ومراجعاً وتاريخاً."
          en="A change set is a bundle of edits to the repository (add, edit, retire or link an object) reviewed and approved together before they touch the repository. Its main effect: the repository changes only after an independent approval, and every change has an author, a reviewer and a history."
        />
        <h3>{ar ? 'من أين يقرأ النظام؟' : 'What does the system read?'}</h3>
        <Bullets
          items={[
            { ar: 'سياسة الحوكمة: أي الأنواع «محكومة»، ومن الأدوار المعتمدة، وهل يُسمح باعتماد المؤلف لنفسه، وأي مسار عمل يُستعمل.', en: 'The governance policy: which types are governed, which roles approve, whether authors may approve their own work, and which workflow applies.' },
            { ar: 'تعريف مسار العمل (القياسي، مرحلتان، سريع، إيقاف عناصر): حالاته وانتقالاته ومن يملك كل انتقال.', en: 'The workflow definition (standard, two-stage, fast-track, retirement): its states, transitions and who owns each.' },
            { ar: 'النموذج الوصفي: لفحص كل بند من الأنواع والخصائص والعلاقات المسموحة.', en: 'The metamodel: to check every item for allowed types, attributes and relations.' },
            { ar: 'المستودع نفسه: رقم إصدار العنصر عند بناء البند، ليُكشف أي تعديل جرى في الأثناء.', en: 'The repository itself: the version of the object when the item was built, so any change made in the meantime is detected.' },
          ]}
        />
        <h3>{ar ? 'العملية كاملة' : 'The whole process'}</h3>
        <StateStrip states={CS_STATES} />
        <Steps items={CHANGESET_FLOW} />
        <Note
          ar="مصدر المجموعة قد يكون المستخدم مباشرة أو استبيان جودة البيانات (يحوّل إجابات الاستبيان إلى بنود تعديل). المسارات الأربعة الجاهزة تختلف في عدد المراحل: القياسي مراجع واحد، والمرحلتان مراجعان مختلفان، والسريع يعتمد ويطبّق معاً، وإيقاف العناصر يتطلب تقييم الأثر أولاً."
          en="A change set may come from a user directly or from a data quality questionnaire (which turns answers into edit items). The four ready workflows differ in stages: standard has one reviewer, two-stage has two different reviewers, fast-track approves and applies together, and retirement needs an impact assessment first."
        />
        <p>
          <Link className="bunyan-btn" href="/governance/change-sets">
            {ar ? 'افتح مجموعات التغيير' : 'Open change sets'}
          </Link>{' '}
          <Link className="bunyan-btn" href="/governance/policy">
            {ar ? 'سياسة الحوكمة' : 'Governance policy'}
          </Link>
        </p>
      </Collapsible>

      <Collapsible id="g11" title={<Title ar="القرارات المعمارية: كيف تعمل وما أثرها؟" en="Architecture decisions: how they work and what they affect" />}>
        <Bullets items={DECISION_LAYERS} />
        <h3>{ar ? 'دورة حياة القرار' : 'The life of a decision'}</h3>
        <StateStrip states={DECISION_FLOW} />
        <Note
          ar="ويمكن أيضاً الإعادة من «قيد المراجعة» إلى المسودة، والرفض (نهائي)، وأن يُحَلّ محل القرار المعتمد قرار أحدث فيصير «محلولاً محله». الإعادة والرفض والتحقق تتطلب سبباً أو دليلاً مكتوباً."
          en="A decision can also be returned from In review to Draft, or rejected (final), and an approved one can be replaced by a newer one, becoming Superseded. Returning, rejecting and verifying need a written reason or evidence."
        />
        <h3>{ar ? 'تأثيرها' : 'What it affects'}</h3>
        <Bullets items={DECISION_EFFECTS} />
        <p>
          <Link className="bunyan-btn" href="/decisions">
            {ar ? 'افتح القرارات المعمارية' : 'Open architecture decisions'}
          </Link>
        </p>
      </Collapsible>

      <Collapsible id="g12" title={<Title ar="رحلة الطلب كاملة: من يطلب، ومن يعتمد، وكيف أتتبعه؟" en="The whole journey of a request: who asks, who approves, how to track it" />}>
        <h3>{ar ? '١) طلب مشروع من إدارة' : '1) A project request from a department'}</h3>
        <StateStrip states={REQUEST_STATES} />
        <Steps items={REQUEST_FLOW} />
        <h3>{ar ? '٢) طلب تغيير في المستودع (مجموعة تغييرات)' : '2) A change to the repository (change set)'}</h3>
        <Para
          ar="الذي يطلب التغيير هو أي مستخدم له صلاحية التحرير (مساهم أو مهندس بنية أو مدير إدارة أو مسؤول). يصل الطلب إلى الاعتماد حين يضغط «أرسل للمراجعة»: ينتقل إلى «قيد المراجعة» ويُشعَر المعتمدون المحدَّدون في السياسة، ويظهر الطلب في صفحة «اعتماداتي» عندهم. الخطوات التفصيلية في القسم السابق."
          en="Anyone with edit rights (contributor, architect, department manager or administrator) can ask for a change. The request reaches approval when they press Submit for review: it moves to In review, the approvers named in the policy are notified, and the request appears in their My approvals page. The detailed steps are in the previous section."
        />
        <StateStrip states={CS_STATES} />
        <h3>{ar ? 'كيف أتتبع انتقال الطلب من أوله إلى آخره؟' : 'How do I follow a request from start to end?'}</h3>
        <Bullets items={TRACKING} />
        <p>
          <Link className="bunyan-btn" href="/approvals">
            {ar ? 'اعتماداتي' : 'My approvals'}
          </Link>{' '}
          <Link className="bunyan-btn" href="/governance/workflows">
            {ar ? 'سير العمل' : 'Workflows'}
          </Link>{' '}
          <Link className="bunyan-btn" href="/requests">
            {ar ? 'طلبات المشاريع' : 'Project requests'}
          </Link>
        </p>
      </Collapsible>
    </>
  );
}
