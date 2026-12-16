'use client';
import Link from 'next/link';
import { Collapsible } from './Collapsible';
import { useI18n } from '@/i18n';

/** What the Workflows page is, and what can and cannot be changed on it. Written from what the page really does. */
export function WorkflowsHelp() {
  const { locale } = useI18n();
  const ar = locale === 'ar';
  const items: { ar: string; en: string }[] = [
    { ar: 'ما هي؟ مسارات الاعتماد الجاهزة لمجموعات التغيير: كل مسار حالات (مسودة، قيد المراجعة، معتمد، مطبّق…) وانتقالات بينها، ولكل انتقال أدوار مسموح لها به. الصفحة تعرضها كما هي ولا تنفّذ شيئاً بنفسها.', en: 'What is it? The ready approval paths for change sets: each path has states (draft, in review, approved, applied…) and transitions between them, and each transition names the roles allowed to take it. The page shows them as they are; it does not run anything itself.' },
    { ar: 'التعديل: لا يُعدَّل مسار من هذه الصفحة. المتاح لمن يملك صلاحية «إدارة سير العمل» (مسؤول النظام) هو تفعيل مسار أو تعطيله بالزر الجانبي، ويُسجَّل ذلك في سجل التدقيق. لا يمكن تعطيل المسار الافتراضي.', en: 'Editing: a path cannot be edited here. Whoever holds the Manage workflows right (the administrator) can only enable or disable a path with the button beside it, and it is written to the audit log. The default path cannot be disabled.' },
    { ar: 'الإضافة: لا توجد إضافة مسار جديد من الواجهة. المسارات الأربعة (القياسي، مرحلتان، سريع، إيقاف عناصر) تُنشأ مع المؤسسة من قوالب في الكود، وإضافة مسار خامس تتم بإضافة قالب جديد للكود.', en: 'Adding: a new path cannot be added from the interface. The four paths (standard, two-stage, fast-track, retirement) are created with the organisation from templates in the code; a fifth is added by adding a template to the code.' },
    { ar: 'الحذف: لا يوجد حذف؛ التعطيل هو البديل، فيبقى المسار وتاريخ ما نُفّذ به.', en: 'Deleting: there is no deletion; disabling is the alternative, so the path and the history of what ran through it stay.' },
    { ar: 'كيف يُختار المسار؟ من «سياسة الحوكمة»: المسار الافتراضي المختار هناك هو الذي تسلكه كل مجموعة تغييرات جديدة. وما بدأ بمسار يكمل به حتى لو تغيّر الافتراضي بعدها.', en: 'How is a path chosen? In the Governance policy: the default path picked there is the one every new change set follows. A change set that started on a path finishes on it even if the default changes later.' },
    { ar: 'ما الذي يفرضه المسار؟ من يستطيع الإرسال (المؤلف فقط)، ومن يعتمد (الأدوار المحددة وبشرط أن يكون شخصاً غير المؤلف)، وهل التعليق إلزامي (في الرفض والإعادة)، وهل يُطبَّق التغيير تلقائياً عند الاعتماد.', en: 'What does a path enforce? Who may submit (the author only), who approves (the named roles, and someone other than the author), whether a comment is mandatory (on reject and return), and whether the change is applied automatically on approval.' },
  ];
  return (
    <Collapsible id="wf-help" boxed title={ar ? 'كيف تعمل هذه الصفحة؟ وما الذي يمكن تعديله؟' : 'How does this page work, and what can be changed?'}>
      <ul className="svc-steps">
        {items.map((x, i) => (
          <li key={i}>{ar ? x.ar : x.en}</li>
        ))}
      </ul>
      <p>
        <Link className="bunyan-btn" href="/governance/policy">
          {ar ? 'سياسة الحوكمة' : 'Governance policy'}
        </Link>
      </p>
    </Collapsible>
  );
}
