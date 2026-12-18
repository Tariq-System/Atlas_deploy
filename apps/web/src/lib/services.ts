/**
 * The service catalogue of Bunyan and its comparison with the benchmarking review (S1 to S10).
 * One source for the services page, so the screen and docs/SERVICE-CATALOG.md say the same thing.
 */
export type Bi = { ar: string; en: string };
export type Coverage = 'complete' | 'partial' | 'planned';
export type DomainKey = 'architecture' | 'governance' | 'portfolio' | 'value' | 'intelligence' | 'trust';

export interface Service {
  id: string;
  domain: DomainKey;
  icon: string;
  /** Route that opens the service, or null when it is planned. */
  href: string | null;
  name: Bi;
  summary: Bi;
  /** Benchmark services (S1 to S10) this service answers. */
  bench: string[];
  status: Coverage;
  /** What a user does, in order. */
  steps: { ar: string[]; en: string[] };
  /** What is still missing (partial and planned services). */
  gap?: Bi;
}

export const DOMAINS: { key: DomainKey; name: Bi; blurb: Bi }[] = [
  {
    key: 'architecture',
    name: { ar: 'محتوى البنية المؤسسية', en: 'Architecture content' },
    blurb: { ar: 'المستودع والنموذج الوصفي والمخططات: الصورة الموثوقة للمؤسسة.', en: 'The repository, metamodel and diagrams: the trusted picture of the organisation.' },
  },
  {
    key: 'governance',
    name: { ar: 'الحوكمة وسير العمل', en: 'Governance and workflow' },
    blurb: { ar: 'لا يتغير شيء في المستودع إلا بمسار مراجعة واعتماد مسجَّل.', en: 'Nothing changes in the repository without a recorded review and approval.' },
  },
  {
    key: 'portfolio',
    name: { ar: 'الإدارات وطلبات المشاريع', en: 'Departments and project requests' },
    blurb: { ar: 'من طلب الإدارة إلى رأي المعماري ثم القرار والتنفيذ.', en: 'From a department request to the architect advice, the decision and delivery.' },
  },
  {
    key: 'value',
    name: { ar: 'الميزانية والقيمة', en: 'Budget and value' },
    blurb: { ar: 'أين يُنفَق المال وما العائد منه.', en: 'Where the money goes and what it returns.' },
  },
  {
    key: 'intelligence',
    name: { ar: 'الذكاء والتحليل والتكامل', en: 'Intelligence, analytics and integration' },
    blurb: { ar: 'لوحات القرار والمساعد الذكي والربط مع الأنظمة الأخرى.', en: 'Decision dashboards, the assistant and links to other systems.' },
  },
  {
    key: 'trust',
    name: { ar: 'الأمان والثقة', en: 'Security and trust' },
    blurb: { ar: 'سجل تدقيق لا يُعدَّل، وعزل للبيانات، ونسخ احتياطية مشفّرة.', en: 'A tamper-evident audit log, data isolation and encrypted backups.' },
  },
];

export const SERVICES: Service[] = [
  {
    id: 'repository',
    domain: 'architecture',
    icon: 'layers',
    href: '/repository',
    name: { ar: 'مستودع البنية', en: 'Architecture repository' },
    summary: {
      ar: 'قائمة موحدة بكل ما تملكه المؤسسة (قدرات، عمليات، تطبيقات، بيانات، خوادم…) وكيف يرتبط بعضه ببعض.',
      en: 'One inventory of everything the organisation owns (capabilities, processes, applications, data, servers…) and how it connects.',
    },
    bench: ['S1', 'S3'],
    status: 'partial',
    steps: {
      ar: ['افتح «المستودع» وابحث أو صفِّ حسب النوع.', 'اضغط «عنصر جديد» واختر النوع ثم املأ الاسم والمالك ودورة الحياة.', 'افتح العنصر وأضف «علاقة» بعنصر آخر (النظام يرفض العلاقة غير المسموحة).', 'إن كان النوع محكوماً فسيتحول التعديل إلى «مجموعة تغييرات» للاعتماد.', 'افتح «جودة المستودع» لترى العناصر المعزولة أو بلا مالك أو بلا وصف أو القديمة.'],
      en: ['Open the repository and search or filter by type.', 'Press New object, choose the type, then fill name, owner and lifecycle.', 'Open the object and add a relationship to another object (invalid ones are refused).', 'If the type is governed, the edit becomes a change set for approval.', 'Open Repository quality to see isolated elements and those with no owner, no description, or out of date.'],
    },
    gap: {
      ar: 'ينقصه: الاستيراد الجماعي من Excel/CMDB، وموعد مراجعة دورية لكل عنصر، والتصدير بصيغة ArchiMate، وربط «المالك» بالوحدات التنظيمية بدل النص الحر.',
      en: 'Missing: bulk import from Excel/CMDB, a periodic review date per object, ArchiMate export, and an owner linked to organisation units instead of free text.',
    },
  },
  {
    id: 'metamodel',
    domain: 'architecture',
    icon: 'book',
    href: '/metamodel',
    name: { ar: 'النموذج الوصفي', en: 'Metamodel' },
    summary: {
      ar: 'القواعد التي تحدد ما يمكن تسجيله: {types} نوع عنصر و{rels} نوع علاقة و{views} منظوراً، وتزيد بالقوالب المطبّقة.',
      en: 'The rules for what can be recorded: {types} object types, {rels} relationship types and {views} viewpoints, growing with applied templates.',
    },
    bench: ['S1'],
    status: 'complete',
    steps: {
      ar: ['افتح «النموذج الوصفي» لتصفح الأنواع والعلاقات والمناظير.', 'لإضافة نوع خاص بجهتك استخدم «القوالب الجاهزة» أو أنشئ نوعاً وأضف خصائصه.', 'عند إضافة علاقة بين عنصرين يعرض النظام أنواع العلاقات المسموحة بينهما فقط.'],
      en: ['Open the metamodel to browse types, relationships and viewpoints.', 'To add an organisation-specific type, apply a ready template or create a type and its attributes.', 'When you add a relationship, only the relation types allowed between the two objects are offered.'],
    },
  },
  {
    id: 'diagrams',
    domain: 'architecture',
    icon: 'diagram',
    href: '/diagrams',
    name: { ar: 'المخططات والمناظير', en: 'Diagrams and viewpoints' },
    summary: {
      ar: 'ارسم صورة لجزء من البنية (مثلاً التطبيقات وتكاملاتها) بترتيب تلقائي، واحفظ إصداراتها وصدّرها.',
      en: 'Draw part of the architecture (for example applications and their integrations) with auto layout, keep versions and export.',
    },
    bench: ['S2', 'S4'],
    status: 'partial',
    steps: {
      ar: ['افتح «المخططات» ثم «جديد» واختر المنظور والعناصر.', 'اضغط «ترتيب تلقائي» ثم اسحب العناصر لتعديل المكان.', 'احفظ (يُنشأ إصدار جديد) أو استرجع إصداراً قديماً، وصدّر SVG أو JSON.'],
      en: ['Open diagrams, press New, choose a viewpoint and objects.', 'Press auto layout, then drag objects to adjust.', 'Save (creates a version) or restore an old one, and export SVG or JSON.'],
    },
    gap: {
      ar: 'ينقصه: خريطة القدرات الحرارية، ومصفوفة قدرة–تطبيق–تقنية، ورسم العمليات BPMN، وخارطة طريق زمنية.',
      en: 'Missing: capability heat map, capability–application–technology matrix, BPMN, and a time-based roadmap.',
    },
  },
  {
    id: 'impact',
    domain: 'architecture',
    icon: 'link',
    href: '/repository',
    name: { ar: 'تحليل الأثر', en: 'Impact analysis' },
    summary: {
      ar: 'قبل إيقاف تطبيق أو تغييره: كل ما يتأثر به من عمليات وخدمات وأصحابها.',
      en: 'Before retiring or changing an application: everything it affects, with owners.',
    },
    bench: ['S8-أ'],
    status: 'partial',
    steps: { ar: ['افتح أي عنصر من «المستودع».', 'انزل إلى قسم «تحليل الأثر» وحدّد العمق (1 إلى 4).', 'اقرأ العناصر المتأثرة مجمّعة بالقرب منهم، ثم افتح أيّاً منها.'], en: ['Open any object from the repository.', 'Go to the Impact analysis section and set the depth (1 to 4).', 'Read the affected objects grouped by distance, and open any of them.'] },
    gap: { ar: 'تحليل الأثر التقني (S8-أ) يعمل. ينقص: إرفاق التقرير تلقائياً بمجموعات التغييرات عالية الخطورة، والحمولة البشرية على الفرق (S8-ب).', en: 'Technical impact analysis (S8-a) works. Missing: attaching the report to high-risk change sets automatically, and the human change load on teams (S8-b).' },
  },
  {
    id: 'smart-create',
    domain: 'architecture',
    icon: 'clipboard',
    href: '/smart-create',
    name: { ar: 'الإنشاء الذكي', en: 'Smart create' },
    summary: {
      ar: 'صِف نظاماً جديداً بنص واحد، فيقترح النموذج اللغوي عناصره وعلاقاته ومنظوراته وموضعه في القدرات والعمليات ومخططه وأثره وخارطة طريقه وخطة اعتماده وقراراته المعمارية. المخرج مقترح تراجعه بنداً بنداً، ولا يُطبَّق إلا في مجموعة تغييرات واحدة تمرّ بالاعتماد.',
      en: 'Describe a new system in one text and the language model proposes its elements, relationships, viewpoints, capability and process placement, diagram, impact, roadmap, approval plan and architecture decisions. The output is a proposal you review item by item; it is applied only in one change set that goes through approval.',
    },
    bench: ['S1', 'S6'],
    status: 'partial',
    steps: {
      ar: ['افتح «الإنشاء الذكي» واكتب عنوان النظام ووصفه (حتى ١٥٠٠ حرف) واختر الإدارة الرئيسية والإدارات المشاركة.', 'اضغط «ولّد»: يتحقق النظام أولاً من وجود نظام مشابه ويعرض روابطه قبل أي استدعاء للنموذج.', 'راجع كل بند: اقبله أو عدّله أو ارفضه، ويفحص الخادم كل بند وفق النموذج الوصفي.', 'اضغط «أرسل للاعتماد» فتُنشأ مجموعة تغييرات واحدة بالمقبول فقط.', 'يعتمدها مراجع غير كاتبها ثم يطبّقها، وعندها يُنشأ المخطط وبنود خارطة الطريق ومسودات القرارات.'],
      en: ['Open Smart create, write the title and description (up to 1500 characters) and choose the main and sharing departments.', 'Press Generate: the system first checks whether a similar system exists and shows links before the model is called.', 'Review each item: accept, edit or reject it; the server checks every item against the metamodel.', 'Press Send for approval: one change set is created with the accepted items only.', 'A reviewer other than the author approves it, then applies it; the diagram, roadmap entries and decision drafts are created at that point.'],
    },
    gap: {
      ar: 'ينقص: تطبيق القالب المقترح تلقائياً (يبقى توصية)، وربط عناصر خارطة الطريق بعلاقات تسلسل في المستودع (النموذج الوصفي لا يسمح بعلاقة بين حزمتي عمل، فيُسجَّل التسلسل في الوصف والتواريخ).',
      en: 'Missing: applying the suggested template automatically (it stays a recommendation), and linking roadmap entries with sequence relationships in the repository (the metamodel has no relationship between two work packages, so the order is kept in the description and the dates).',
    },
  },
  {
    id: 'decisions',
    domain: 'governance',
    icon: 'book',
    href: '/decisions',
    name: { ar: 'سجل القرارات المعمارية', en: 'Architecture decision register' },
    summary: {
      ar: 'كل قرار يحدد شكل البنية يُسجَّل بسياقه وخياراته ومبرره وما جرى التنازل عنه، ويُراجَع ويُعتمد، ويرتبط بالعناصر التي يؤثر فيها.',
      en: 'Every decision that shapes the architecture is recorded with its context, options, reasons and trade-offs, reviewed and approved, and linked to the elements it affects.',
    },
    bench: ['S6'],
    status: 'partial',
    steps: {
      ar: ['أنشئ مسودة بعنوان القرار.', 'أكمل السياق والخيارين على الأقل والمبرر وما تتنازل عنه، واربطه بعناصر المستودع.', 'للقرار البنيوي أضف مقارنة موزونة، فيُظهر النظام هل يصمد الترتيب عند تغيير الأوزان.', 'أرسله للمراجعة، فيعتمده مراجع غير كاتبه (واثنان للقرار البنيوي).', 'سجّل التنفيذ والتحقق، وحدّد تاريخ المراجعة.'],
      en: ['Create a draft with the decision title.', 'Complete the context, at least two options, the reasons and what is given up, and link it to repository elements.', 'For a structural decision add a weighted comparison; the system shows whether the ranking holds when weights change.', 'Send it for review: a reviewer other than the author approves it (two for a structural decision).', 'Record implementation and verification, and set the review date.'],
    },
    gap: {
      ar: 'ينقص ربط القرار بدوال لياقة آلية وبالمعايير والاستثناءات، وربطه بالطلبات والفجوات والمبادرات.',
      en: 'Still missing: automated fitness checks, links to standards and exceptions, and links to requests, gaps and initiatives.',
    },
  },
  {
    id: 'change-sets',
    domain: 'governance',
    icon: 'flow',
    href: '/governance/change-sets',
    name: { ar: 'مجموعات التغييرات والاعتماد', en: 'Change sets and approval' },
    summary: {
      ar: 'تعديلات المستودع الحساسة تُجمع في «مجموعة تغييرات» تُراجَع وتُعتمد ثم تُطبَّق، مع فصل بين من يقترح ومن يعتمد.',
      en: 'Sensitive repository edits are bundled in a change set that is reviewed, approved and applied, with separation of duties.',
    },
    bench: ['S6'],
    status: 'complete',
    steps: {
      ar: ['أنشئ مجموعة تغييرات وأضف إليها العناصر والعلاقات المراد تعديلها.', 'أرسلها للمراجعة.', 'المراجع يعتمد أو يعيد أو يرفض مع سبب.', 'بعد الاعتماد تُطبَّق على المستودع ويُسجَّل كل شيء في سجل التدقيق.'],
      en: ['Create a change set and add the objects and relationships to change.', 'Submit it for review.', 'A reviewer approves, returns or rejects with a reason.', 'After approval it is applied and everything is recorded in the audit log.'],
    },
  },
  {
    id: 'workflows',
    domain: 'governance',
    icon: 'list',
    href: '/governance/workflows',
    name: { ar: 'سير العمل والسياسة', en: 'Workflows and policy' },
    summary: {
      ar: 'قوالب سير عمل جاهزة (مرحلة واحدة، مرحلتان، تقييم أثر) وسياسة تحدد الأنواع المحكومة ومن يعتمد.',
      en: 'Ready workflow templates (one stage, two stages, impact assessment) and a policy for governed types and approvers.',
    },
    bench: ['S6'],
    status: 'complete',
    steps: {
      ar: ['من «سير العمل» اختر القالب الأنسب أو عدّل مراحله.', 'من «السياسة» حدّد الأنواع المحكومة ومن يحق له الاعتماد وهل يُسمح باعتماد الشخص لتغييره.'],
      en: ['In workflows, pick or adjust a template.', 'In policy, choose governed types, who may approve and whether self-approval is allowed.'],
    },
  },
  {
    id: 'tasks',
    domain: 'governance',
    icon: 'clipboard',
    href: '/tasks',
    name: { ar: 'المهام والإشعارات', en: 'Tasks and notifications' },
    summary: {
      ar: 'أسند مهمة إلى موظف في مكتب البنية المؤسسية أو مدير النظام، وحدّد لها موعداً نهائياً، وتابع إنجازها.',
      en: 'Assign a task to an enterprise architecture office member or the administrator, set a deadline and follow it up.',
    },
    bench: ['S6', 'S1'],
    status: 'complete',
    steps: {
      ar: ['أنشئ مهمة بعنوان ووصف وموعد نهائي.', 'يصل المكلّف إشعار بها.', 'يحدّث المكلّف حالتها حتى الإنجاز.'],
      en: ['Create a task with a title, a description and a deadline.', 'The assignee receives a notification.', 'The assignee updates its status until it is done.'],
    },
  },
  {
    id: 'impact',
    domain: 'architecture',
    icon: 'route',
    href: '/impact',
    name: { ar: 'تحليل الأثر والإخطار', en: 'Impact analysis and notice' },
    summary: {
      ar: 'اختر أي عنصر فيقرأ النظام علاقاته من قاعدة البيانات ويرسم ما يؤثر فيه وما يتأثر به، ويخبرك بما يحدث لو حُذف.',
      en: 'Pick any element and the platform reads its relationships from the database, draws what affects it and what it affects, and tells you what deleting it would cost.',
    },
    bench: [],
    status: 'complete',
    steps: {
      ar: ['افتح «تحليل الأثر» وابحث عن العنصر.', 'اختر المسافة ثم اضغط «تحليل الأثر».', 'اقرأ الرسم، ثم الإخطار الذي يبيّن أثر الحذف بمستوى ومبررات.'],
      en: ['Open Impact analysis and search for the element.', 'Choose the distance and press Analyse impact.', 'Read the drawing, then the notice that shows the cost of deleting it with a level and reasons.'],
    },
  },
  {
    id: 'views',
    domain: 'architecture',
    icon: 'grid',
    href: '/views',
    name: { ar: 'المناظير المعمارية', en: 'Architecture views' },
    summary: {
      ar: 'اثنا عشر منظراً معمارياً يولّد النظام رسمها من المستودع: القدرات والعمليات والتطبيقات والتكامل والبيانات والتقنية والأمن والأثر والاستراتيجية.',
      en: 'Twelve architecture views drawn from the repository: capabilities, processes, applications, integration, data, technology, security, impact and strategy.',
    },
    bench: [],
    status: 'complete',
    steps: {
      ar: ['افتح «المناظير المعمارية».', 'اختر المنظر الذي يناسب سؤالك.', 'اضغط أي عنصر في الرسم لفتح صفحته.'],
      en: ['Open Architecture views.', 'Choose the view that fits your question.', 'Click any element in the drawing to open its page.'],
    },
  },
  {
    id: 'roadmap',
    domain: 'architecture',
    icon: 'flow',
    href: '/roadmap',
    name: { ar: 'خارطة الطريق', en: 'Roadmap' },
    summary: {
      ar: 'تحليل للوضع الراهن وما هو مخطط، بالسنوات: المشاريع والرخص والعناصر ذات التاريخ المستهدف، بعناوينها فقط.',
      en: 'The current situation and what is planned, by year: projects, licences and elements with a target date, by title only.',
    },
    bench: [],
    status: 'complete',
    steps: {
      ar: ['افتح «خارطة الطريق».', 'اقرأ كل سنة كموجة بعناوينها.', 'اضغط العنوان لفتح المشروع أو الرخصة أو العنصر.'],
      en: ['Open Roadmap.', 'Read each year as a wave of titles.', 'Click a title to open the project, licence or element.'],
    },
  },
  {
    id: 'gates',
    domain: 'governance',
    icon: 'check',
    href: null,
    name: { ar: 'بوابات الاستثمار ولجنة المراجعة المعمارية', en: 'Investment gates and architecture review board' },
    summary: {
      ar: 'نقاط ضبط على المبادرة (تأسيس، تصميم، إطلاق) بقائمة جاهزية ونصاب وقرار مشروط بمتابعة.',
      en: 'Control points on an initiative (set-up, design, launch) with readiness checklist, quorum and conditional decisions with follow-up.',
    },
    bench: ['S6'],
    status: 'planned',
    steps: { ar: ['تُستدعى البوابة عند مرحلة محددة.', 'يُتحقق آلياً من اكتمال القائمة.', 'تُسجَّل القرارات والشروط وتفتح مهام متابعة بمواعيد.'], en: ['A gate is called at a stage.', 'Checklist completeness is checked automatically.', 'Decisions and conditions are recorded and open dated follow-up tasks.'] },
    gap: { ar: 'جزئي اليوم عبر «طلبات المشاريع» (موافقة/رفض/استيضاح). ينقص: قوائم الجاهزية والنصاب والشروط المتابَعة.', en: 'Partly covered by project requests (approve/reject/clarify). Missing: readiness checklists, quorum and tracked conditions.' },
  },
  {
    id: 'departments',
    domain: 'portfolio',
    icon: 'users',
    href: '/departments',
    name: { ar: 'الإدارات وملفاتها', en: 'Departments and profiles' },
    summary: {
      ar: 'هيكل الإدارات مع ملف لكل إدارة (النطاق والتوجهات والخصائص) وميزانيتها ومستشارها المعماري.',
      en: 'The department tree with a profile per department (scope, directions, characteristics), budget and architect advisor.',
    },
    bench: ['S5'],
    status: 'partial',
    steps: {
      ar: ['افتح «الإدارات» واختر إدارة.', 'حدّث ملفها يدوياً أو بالتحليل الذكي من نص مرفق.', 'عيّن المدير والمستشار والمستشار الثانوي.'],
      en: ['Open departments and choose one.', 'Update its profile by hand or by AI analysis of a text.', 'Set the manager, advisor and secondary advisor.'],
    },
    gap: { ar: 'الإدارات منفصلة عن «الوحدات التنظيمية» في المستودع. ربطهما يمنح ملكية حقيقية للأنظمة.', en: 'Departments are separate from organisation-unit objects in the repository. Linking them gives systems real ownership.' },
  },
  {
    id: 'requests',
    domain: 'portfolio',
    icon: 'clipboard',
    href: '/requests',
    name: { ar: 'طلبات المشاريع الرقمية', en: 'Digital project requests' },
    summary: {
      ar: 'مدير الإدارة يقدم طلباً، المستشار المعماري يراجعه ويُبدي رأياً (بدعم الذكاء الاصطناعي)، ثم قرار وتنفيذ ومصروفات.',
      en: 'A department manager files a request, the architect advisor reviews it with AI support, then decision, execution and expenses.',
    },
    bench: ['S5', 'S6'],
    status: 'partial',
    steps: {
      ar: ['من صفحة الإدارة اضغط «طلب جديد» واكتب الوصف والتكلفة.', 'يراجع المستشار ويصدر رأياً: موافقة، رفض، استشارة، أو طلب استيضاح.', 'عند الموافقة يبدأ التنفيذ وتُسجَّل المصروفات على الطلب.'],
      en: ['From a department page press New request and describe it with cost.', 'The advisor reviews and decides: approve, reject, consult or ask for clarification.', 'On approval execution starts and expenses are recorded on the request.'],
    },
    gap: { ar: 'ينقص: تقييم الأولوية (قيمة × جهد)، وسعة الفريق، والتبعيات، وربط الطلب بقدرات وتطبيقات المستودع، ومؤشر صحة المبادرة.', en: 'Missing: value × effort scoring, team capacity, dependencies, links to repository capabilities and applications, and an initiative health indicator.' },
  },
  {
    id: 'budget',
    domain: 'value',
    icon: 'database',
    href: '/budget',
    name: { ar: 'الميزانية والمصروفات', en: 'Budget and spending' },
    summary: {
      ar: 'ميزانية سنوية لكل إدارة، وما خُصِّص للمشاريع وما صُرف فعلاً، مع تقرير وجدول زمني.',
      en: 'An annual budget per department, what was allocated to projects and what was spent, with report and timeline.',
    },
    bench: ['S7'],
    status: 'partial',
    steps: {
      ar: ['حدد ميزانية السنة لكل إدارة.', 'تُخصَّص مبالغ للطلبات المعتمدة ويُسجَّل المصروف.', 'اطلب تقرير الفترة أو الجدول الزمني.'],
      en: ['Set the yearly budget for each department.', 'Allocate amounts to approved requests and record spending.', 'Open the period report or the timeline.'],
    },
    gap: { ar: 'يغطي جانب التكلفة فقط. ينقص: المنفعة المتوقعة وخط الأساس والمنفعة المعترف بها والانحراف.', en: 'Covers cost only. Missing: expected benefit, baseline, recognised benefit and variance.' },
  },
  {
    id: 'licenses',
    domain: 'value',
    icon: 'key',
    href: '/licenses',
    name: { ar: 'التراخيص والاشتراكات', en: 'Licences and subscriptions' },
    summary: {
      ar: 'سجل التراخيص (مفاتيحها مشفّرة) وتواريخ التجديد وتوقع التكلفة وتقرير الإنفاق.',
      en: 'Licence register (keys encrypted), renewal dates, cost forecast and spend report.',
    },
    bench: ['S3'],
    status: 'partial',
    steps: {
      ar: ['أضف الترخيص وتاريخ انتهائه وتكلفته.', 'راجع «التوقع» لمعرفة ما سيُجدَّد قريباً.', 'اعرض المفتاح عند الحاجة (يُسجَّل الاطلاع).'],
      en: ['Add a licence with its expiry and cost.', 'Check the forecast for upcoming renewals.', 'Reveal the key only when needed (access is logged).'],
    },
    gap: { ar: 'ينقص ربط الترخيص بمكوّن التطبيق في المستودع وتقييم الملاءمة (استثمار/حفظ/تهجير/إيقاف).', en: 'Missing: link from licence to the application component and a fit assessment (invest/keep/migrate/retire).' },
  },
  {
    id: 'dashboard',
    domain: 'intelligence',
    icon: 'home',
    href: '/',
    name: { ar: 'مركز القيادة', en: 'Command centre' },
    summary: {
      ar: 'نظرة واحدة: حجم المستودع، اكتمال البيانات، الاعتمادات المنتظرة، سلامة سجل التدقيق.',
      en: 'One view: repository size, data completeness, pending approvals, audit log integrity.',
    },
    bench: ['S10'],
    status: 'partial',
    steps: { ar: ['افتح الصفحة الرئيسية.', 'اضغط أي مؤشر للوصول إلى القائمة التفصيلية.'], en: ['Open the home page.', 'Press any metric to reach its detailed list.'] },
    gap: { ar: 'ينقص: لوحة تنفيذية للمبادرات والمنافع والتنبيهات بعتبات.', en: 'Missing: an executive board for initiatives, benefits and threshold alerts.' },
  },
  {
    id: 'assistant',
    domain: 'intelligence',
    icon: 'help',
    href: null,
    name: { ar: 'المساعد الذكي', en: 'AI assistant' },
    summary: {
      ar: 'اسأله كيف تستخدم النظام أو ما معنى مصطلح، من الزر العائم أسفل الشاشة. (ميزة تفوق ما في البنشمارك).',
      en: 'Ask how to use the system or what a term means, from the floating button. (Beyond the benchmark.)',
    },
    bench: [],
    status: 'complete',
    steps: { ar: ['اضغط زر المساعد أسفل الشاشة.', 'اكتب سؤالك بالعربية أو الإنجليزية.'], en: ['Press the assistant button at the bottom.', 'Type your question in Arabic or English.'] },
  },
  {
    id: 'integrations',
    domain: 'intelligence',
    icon: 'globe',
    href: null,
    name: { ar: 'التكاملات والاستيراد', en: 'Integrations and import' },
    summary: {
      ar: 'ربط بأنظمة الجهة (CMDB، المالية، إدارة المشاريع) واستيراد جماعي للبيانات.',
      en: 'Links to the organisation systems (CMDB, finance, project tools) and bulk data import.',
    },
    bench: ['S10'],
    status: 'planned',
    steps: { ar: ['حمّل قالب Excel.', 'عبّئ العناصر والعلاقات.', 'ارفعه، يُفحص بالنموذج الوصفي ثم يُعرض قبل الاعتماد.'], en: ['Download the Excel template.', 'Fill in objects and relationships.', 'Upload it; it is validated against the metamodel and shown before approval.'] },
    gap: { ar: 'اليوم يوجد رموز وصول API فقط. لا موصلات ولا Webhooks ولا استيراد.', en: 'Today only API access tokens exist. No connectors, webhooks or import.' },
  },
  {
    id: 'audit',
    domain: 'trust',
    icon: 'log',
    href: '/admin/audit',
    name: { ar: 'سجل التدقيق المتسلسل', en: 'Chained audit log' },
    summary: {
      ar: 'كل إجراء مسجَّل ومرتبط بما قبله بالتجزئة، فأي تلاعب يظهر عند التحقق. (يفوق البنشمارك).',
      en: 'Every action is logged and hash-linked to the previous one, so tampering shows on verification. (Beyond the benchmark.)',
    },
    bench: [],
    status: 'complete',
    steps: { ar: ['افتح «سجل التدقيق» وصفِّ حسب الإجراء أو المستخدم.', 'اضغط «تحقق» للتأكد من سلامة السلسلة.', 'صدّر السجل CSV.'], en: ['Open the audit log and filter by action or user.', 'Press verify to check chain integrity.', 'Export the log as CSV.'] },
  },
  {
    id: 'security',
    domain: 'trust',
    icon: 'lock',
    href: '/admin/isolation',
    name: { ar: 'الهوية والعزل والنسخ الاحتياطي', en: 'Identity, isolation and backups' },
    summary: {
      ar: 'دخول موحد (OIDC/SAML) وتحقق بخطوتين، وعزل صفوف البيانات في القاعدة، ونسخ مشفّرة مع اختبار استعادة.',
      en: 'Single sign-on (OIDC/SAML), two-step verification, row-level data isolation and encrypted backups with restore tests.',
    },
    bench: [],
    status: 'complete',
    steps: { ar: ['من «الهوية» اربط مزود الدخول.', 'من «النسخ الاحتياطي» أنشئ نسخة واختبر استعادتها.', 'من «العزل» شغّل فحص عزل البيانات.'], en: ['In identity, connect your sign-in provider.', 'In backups, create a backup and test its restore.', 'In isolation, run the data isolation check.'] },
  },
];

export interface BenchRow {
  id: string;
  name: Bi;
  status: Coverage;
  covered: Bi;
  next: Bi;
  phase: number;
}

/** The ten benchmark services against what Bunyan has today. Phase numbers match docs/SERVICE-CATALOG.md. */
export const BENCHMARK: BenchRow[] = [
  { id: 'S1', name: { ar: 'مستودع البنية والنمذجة', en: 'Repository and modelling' }, status: 'partial', phase: 1, covered: { ar: 'عناصر وعلاقات وإصدارات وتدقيق ونموذج وصفي واسع', en: 'Objects, relationships, versions, audit, wide metamodel' }, next: { ar: 'استيراد جماعي، مراجعة دورية، تصدير ArchiMate، مالك مرتبط', en: 'Bulk import, periodic review, ArchiMate export, linked owner' } },
  { id: 'S2', name: { ar: 'نمذجة القدرات والعمليات', en: 'Capability and process modelling' }, status: 'partial', phase: 1, covered: { ar: 'نوع قدرة وعملية ومخططات', en: 'Capability and process types, diagrams' }, next: { ar: 'شجرة قدرات ومصفوفة ربط وخريطة حرارية', en: 'Capability tree, mapping matrix, heat map' } },
  { id: 'S3', name: { ar: 'جرد التطبيقات وعقلنتها', en: 'Application inventory and rationalisation' }, status: 'partial', phase: 2, covered: { ar: 'خصائص التطبيق والتكلفة والتراخيص', en: 'Application attributes, cost, licences' }, next: { ar: 'تقييم ثنائي المحور وتصنيف قرار لكل تطبيق', en: 'Two-axis assessment and a decision class per application' } },
  { id: 'S4', name: { ar: 'خارطة الطريق والانتقال', en: 'Roadmap and transition' }, status: 'partial', phase: 4, covered: { ar: 'أنواع المرحلة والفجوة وحزمة العمل', en: 'Plateau, gap and work package types' }, next: { ar: 'عرض زمني وتوليد حزم انتقال إلى مبادرات', en: 'Timeline view and transition packages that become initiatives' } },
  { id: 'S5', name: { ar: 'إدارة محفظة المبادرات', en: 'Initiative portfolio' }, status: 'partial', phase: 3, covered: { ar: 'طلبات المشاريع من الإدارات مع رأي المستشار', en: 'Department project requests with advisor opinion' }, next: { ar: 'أولوية وسعة وتبعيات وصحة وربط بالمستودع', en: 'Priority, capacity, dependencies, health, repository links' } },
  { id: 'S6', name: { ar: 'الحوكمة والبوابات', en: 'Governance and gates' }, status: 'partial', phase: 3, covered: { ar: 'مجموعات التغييرات وسير العمل والفصل بين المهام', en: 'Change sets, workflows, separation of duties' }, next: { ar: 'بوابات الاستثمار بقوائم جاهزية وشروط متابَعة', en: 'Investment gates with checklists and tracked conditions' } },
  { id: 'S7', name: { ar: 'قياس المنافع', en: 'Benefits tracking' }, status: 'partial', phase: 5, covered: { ar: 'الميزانية والمصروفات', en: 'Budget and spending' }, next: { ar: 'بزنس كيس وخط أساس ومنفعة متوقعة مقابل معترف بها', en: 'Business case, baseline, expected versus recognised benefit' } },
  { id: 'S8', name: { ar: 'تحليل الأثر (تقني وبشري)', en: 'Impact analysis (technical and human)' }, status: 'partial', phase: 4, covered: { ar: 'اجتياز العلاقات حتى خمس درجات مع التجميع بالمسافة', en: 'Relationship traversal up to five hops, grouped by distance' }, next: { ar: 'إرفاق التقرير بمجموعات التغييرات عالية الخطورة، ثم حمولة التغيير على الفرق', en: 'Attach the report to high-risk change sets, then change load per team' } },
  { id: 'S9', name: { ar: 'التبني الرقمي', en: 'Digital adoption' }, status: 'planned', phase: 6, covered: { ar: 'لا شيء (مساعد ذكي فقط)', en: 'Nothing (assistant only)' }, next: { ar: 'مؤجل: أدوات خارجية أنسب', en: 'Deferred: external tools fit better' } },
  { id: 'S10', name: { ar: 'التكاملات واللوحات والتنبيهات', en: 'Integrations, dashboards and alerts' }, status: 'partial', phase: 5, covered: { ar: 'مركز القيادة ورموز API والإشعارات', en: 'Command centre, API tokens, notifications' }, next: { ar: 'موصلات واستيراد ولوحة تنفيذية وتنبيهات بعتبات', en: 'Connectors, import, executive board, threshold alerts' } },
];

export interface Phase {
  n: number;
  name: Bi;
  scope: Bi;
  done: Bi;
}

/** The gap-closing path. The order follows the dependencies the benchmark names: repository first, decisions next, value after. */
export const ROADMAP: Phase[] = [
  { n: 0, name: { ar: 'تثبيت الأساس', en: 'Foundation' }, scope: { ar: 'ربط الإدارات بالوحدات التنظيمية، تحويل «المالك» إلى مرجع، إدخال بيانات الجهة الحقيقية، قواعد جودة (لا عنصر معزول بلا سبب).', en: 'Link departments to organisation units, make owner a reference, load the real organisation data, add quality rules (no unexplained orphan).' }, done: { ar: 'كل نظام له مالك من الهيكل، ولا عناصر معزولة.', en: 'Every system has an owner from the structure and no orphans.' } },
  { n: 1, name: { ar: 'المستودع الكامل', en: 'Complete repository' }, scope: { ar: 'استيراد Excel، مراجعة دورية، تصدير ArchiMate، شجرة القدرات ومصفوفة قدرة–تطبيق.', en: 'Excel import, periodic review, ArchiMate export, capability tree and capability–application matrix.' }, done: { ar: 'جرد أولي مكتمل ونسبة اكتمال فوق 90%.', en: 'Initial inventory done, completeness above 90%.' } },
  { n: 2, name: { ar: 'عقلنة التطبيقات', en: 'Application rationalisation' }, scope: { ar: 'تقييم الملاءمة التقنية والعملية وتصنيف القرار وربط التراخيص بالتطبيقات.', en: 'Business and technical fit, decision class, licences linked to applications.' }, done: { ar: 'كل تطبيق مصنَّف وقرارات الإيقاف لها وفورات مقدّرة.', en: 'Every application classified with estimated savings for retirements.' } },
  { n: 3, name: { ar: 'المحفظة والبوابات', en: 'Portfolio and gates' }, scope: { ar: 'تحويل الطلبات إلى مبادرات بأولوية وسعة وتبعيات وصحة، وبوابات بقوائم جاهزية وشروط.', en: 'Turn requests into initiatives with priority, capacity, dependencies and health, plus gates with checklists and conditions.' }, done: { ar: 'زمن دورة القرار مقاس، ولا مبادرة بلا راعٍ وبلا قدرة مرتبطة.', en: 'Decision cycle time is measured; no initiative without sponsor and linked capability.' } },
  { n: 4, name: { ar: 'الأثر وخارطة الطريق', en: 'Impact and roadmap' }, scope: { ar: 'تقرير الأثر التقني، عرض زمني للانتقال، ثم الحمولة البشرية على الفرق.', en: 'Technical impact report, transition timeline, then human change load per team.' }, done: { ar: 'تقرير أثر يُرفق بكل مجموعة تغييرات عالية الخطورة.', en: 'An impact report is attached to every high-risk change set.' } },
  { n: 5, name: { ar: 'القيمة والتكامل', en: 'Value and integration' }, scope: { ar: 'بزنس كيس ومنافع، لوحة تنفيذية، تنبيهات بعتبات، موصلات.', en: 'Business case and benefits, executive board, threshold alerts, connectors.' }, done: { ar: 'منافع معترف بها مقابل المتوقعة تظهر في اللوحة التنفيذية.', en: 'Recognised versus expected benefits appear on the executive board.' } },
  { n: 6, name: { ar: 'التبني (اختياري)', en: 'Adoption (optional)' }, scope: { ar: 'إرشاد داخل التطبيقات ومؤشرات تبني، عبر أدوات مختصة.', en: 'In-app guidance and adoption indicators, through specialised tools.' }, done: { ar: 'مؤشرات تبني ما بعد الإطلاق.', en: 'Post-launch adoption indicators.' } },
];
