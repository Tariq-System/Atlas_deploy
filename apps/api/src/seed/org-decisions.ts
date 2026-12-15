// Sample architecture decisions for the demonstration, about the Rayat example. They are written for the demonstration and
// show each stage of the lifecycle; they are not records of decisions the corporation took.
export interface SampleDecision {
  title: string;
  structural: boolean;
  elements: string[]; // names of repository elements
  context: string;
  options: { name: string; description: string; consequences: string; scores?: number[] }[];
  criteria: { name: string; weight: number }[];
  decision: string;
  rationale: string;
  consequences: string;
  tradeoffs: string;
  characteristics: string[];
  admPhase: string;
  revisitDate: string;
  /** How far the decision is taken: approvals by distinct reviewers, then optional implementation and verification. */
  approvals: number;
  implement?: string;
  verify?: string;
  submit: boolean;
}

export const SAMPLE_DECISIONS: SampleDecision[] = [
  {
    title: 'إبقاء رايات المنصة الوحيدة لشؤون المتدربين',
    structural: true,
    elements: ['Banner', 'Blackboard LMS'],
    context: 'يعمل رايات على منصة Banner ويخدم القبول والتسجيل والرسوم والتخرج. طُرح بديل بنظام جديد، وبيانات الأعوام السابقة والتكاملات القائمة تجعل التبديل مكلفاً.',
    options: [
      { name: 'إبقاء رايات وتطويره', description: 'نبقى على Banner مع الأدوات المحلية OSS وMDUU وArgos', consequences: 'استمرارية وأقل مخاطرة، مع الارتباط بمورد واحد', scores: [5, 4, 3] },
      { name: 'استبدال بنظام جديد', description: 'اختيار نظام معلومات طلابي جديد وترحيل البيانات إليه', consequences: 'مرونة أعلى مع كلفة ترحيل ومخاطرة تشغيلية', scores: [2, 2, 5] },
      { name: 'نظامان متوازيان', description: 'إبقاء رايات ونظام جديد لبعض الخدمات', consequences: 'تكرار البيانات وتعقيد التكامل', scores: [2, 3, 3] },
    ],
    criteria: [
      { name: 'استمرارية الخدمة', weight: 0.4 },
      { name: 'التكلفة', weight: 0.3 },
      { name: 'المرونة المستقبلية', weight: 0.3 },
    ],
    decision: 'نُبقي رايات المنصة الوحيدة لشؤون المتدربين ونطوّره بالأدوات المحلية.',
    rationale: 'بيانات الأعوام السابقة والتكاملات القائمة مع بوابة القبول وسداد والنظام المالي تجعل الاستبدال عالي المخاطرة، ولا يوجد سبب ملحّ لتحمل كلفة الترحيل. يُعاد التقييم عند ظهور قيد جديد.',
    consequences: 'استمرار الارتباط بمورد واحد، والحاجة إلى توثيق التكاملات والمالكين.',
    tradeoffs: 'نتنازل عن مرونة منصة جديدة مقابل الاستقرار، وتتحمل إدارة شؤون المتدربين قيود المورد.',
    characteristics: ['availability', 'cost'],
    admPhase: 'C',
    revisitDate: '2027-12-31',
    approvals: 2,
    implement: 'اعتُمد في خطة التطوير ولا تغيير على المنصة.',
    verify: 'روجعت التكاملات القائمة وتبيّن أنها تعمل دون تغيير.',
    submit: true,
  },
  {
    title: 'التكامل المالي عبر خدمة القيد لا عبر قاعدة بيانات مشتركة',
    structural: true,
    elements: ['Banner', 'Financial system', 'Financial posting service'],
    context: 'يحتاج رايات إلى إرسال الرسوم والمدفوعات إلى النظام المالي. يمكن مشاركة قاعدة البيانات أو تمرير القيود عبر خدمة محددة.',
    options: [
      { name: 'خدمة قيد مالي', description: 'يرسل رايات القيود عبر خدمة يقدمها النظام المالي', consequences: 'فصل الملكية مع حاجة إلى معالجة الأخطاء', scores: [5, 4, 2] },
      { name: 'قاعدة بيانات مشتركة', description: 'يقرأ كل نظام جداول الآخر مباشرة', consequences: 'سرعة في التنفيذ مع اقتران شديد', scores: [1, 2, 5] },
    ],
    criteria: [
      { name: 'الفصل بين الأنظمة', weight: 0.5 },
      { name: 'سهولة الصيانة', weight: 0.3 },
      { name: 'سرعة التنفيذ', weight: 0.2 },
    ],
    decision: 'يرسل رايات القيود المالية عبر خدمة القيد المالي، ولا تُشارَك قاعدة البيانات.',
    rationale: 'مشاركة قاعدة البيانات تجعل النظامين وحدة نشر واحدة وتمنع تغيير أحدهما دون الآخر، والخدمة تُبقي ملكية البيانات المالية لإدارة الشؤون المالية.',
    consequences: 'يلزم تصميم مسار لمعالجة فشل الإرسال وإعادة المحاولة.',
    tradeoffs: 'نتنازل عن سرعة التنفيذ ونتحمل جهد معالجة الأخطاء مقابل استقلال الأنظمة.',
    characteristics: ['maintainability', 'interoperability'],
    admPhase: 'C',
    revisitDate: '2027-09-30',
    approvals: 1, // a structural decision needs two: it stays in review
    submit: true,
  },
  {
    title: 'نقل الجدولة الآلية إلى رايات وإيقاف Uni Time',
    structural: false,
    elements: ['Uni Time', 'Banner'],
    context: 'يُجدول Uni Time الشعب خارج رايات، وتفيد وثائق الأرشيف بإيقافه بعد تجربة لسوء الأداء. بقاء حالته غير مؤكدة يربك المالكين.',
    options: [
      { name: 'إيقاف Uni Time', description: 'تُبنى الجداول داخل رايات بأدواته', consequences: 'نظام أقل للصيانة مع جهد في نقل قواعد الجدولة' },
      { name: 'إبقاء Uni Time', description: 'يستمر الربط الحالي مع رايات', consequences: 'لا جهد نقل مع بقاء تكامل غير موثق' },
    ],
    criteria: [],
    decision: 'نوقف Uni Time ونعتمد الجدولة داخل رايات.',
    rationale: 'الإفادات تشير إلى توقف العمل به، وإبقاء نظام غير مؤكد الحالة يزيد كلفة التكامل والتوثيق دون منفعة موثقة.',
    consequences: 'تُنقل قواعد الجدولة إلى رايات ويُحدَّث سجل التطبيقات بحالة الإيقاف.',
    tradeoffs: 'نتنازل عن ميزات الجدولة الآلية التي قدمها النظام لو استُأنف، ويتحمل منسقو الجداول تغيير طريقة العمل.',
    characteristics: ['maintainability'],
    admPhase: 'E',
    revisitDate: '2027-06-30',
    approvals: 1,
    submit: true,
  },
  {
    title: 'اعتماد منظومة هوية مركزية للأنظمة الرئيسية',
    structural: false,
    elements: ['Identity and access management', 'Banner', 'HR system', 'Financial system'],
    context: 'لكل نظام صلاحياته الخاصة، فيتأخر منح الدخول وسحبه عند انتقال الموظف أو مغادرته. الأمن السيبراني يقترح منظومة مركزية.',
    options: [
      { name: 'منظومة هوية مركزية', description: 'تستقبل حركة الموظفين من الموارد البشرية وتمنح الدخول للأنظمة', consequences: 'ضبط موحد مع جهد ربط كل نظام' },
      { name: 'إبقاء إدارة كل نظام لصلاحياته', description: 'تبقى الصلاحيات داخل كل نظام', consequences: 'لا جهد جديد مع بقاء تأخر سحب الصلاحيات' },
    ],
    criteria: [],
    decision: 'نعتمد منظومة هوية مركزية تغذيها الموارد البشرية.',
    rationale: 'تأخر سحب الصلاحيات عند المغادرة خطر أمني قائم، والمنظومة المركزية تجعل السحب تلقائياً من مصدر واحد.',
    consequences: 'يلزم ربط رايات والنظامين المالي والبشري بالمنظومة وتحديد مالكها.',
    tradeoffs: 'نتنازل عن استقلال كل نظام بصلاحياته، وتتحمل إدارة الأمن السيبراني مسؤولية المنظومة.',
    characteristics: ['security'],
    admPhase: 'D',
    revisitDate: '2027-12-31',
    approvals: 0,
    submit: false, // left as a draft
  },
];
