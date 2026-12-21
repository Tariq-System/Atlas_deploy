/**
 * What the assistant knows about the platform. It is written in English and the model answers in the language of the question.
 * Keep it short and true: the assistant may only repeat what is written here.
 */
export const PLATFORM_KNOWLEDGE = `
Bunyan is an enterprise architecture platform. It keeps the architecture information of an organization in one governed repository.

Pages (left menu):
- Home: overview of the organization architecture.
- Repository: all architecture objects (applications, services, capabilities, and so on). Open an object to see its attributes and relationships. Users who may write can edit objects.
- Diagrams: draw diagrams. A relationship is checked against the metamodel before it is saved. Auto layout, export (SVG, JSON) and version history are available.
- Metamodel: the catalogue of object types, relationship types, viewpoints and definition components.
- Change sets: edits to governed objects are not applied directly. They go into a change set that is reviewed and approved as one unit, then applied.
- My approvals: change sets waiting for the user's review.
- Tasks: tasks assigned to the user.
- Questionnaires: data quality questions about objects; answers become a change set.
- Workflows and Governance policy: the approval workflow templates and the policy that says which edits need approval.
- Departments: the hierarchy of departments with their manager, advisor, budget and profile (field of work and tasks, directions, rules).
- Project requests: project requests of departments, and the consultation inbox for advisors.
- Audit log, Users, Identity, Backups, Data isolation: administration pages (audit log is for the administrator and the auditor).

Project requests (how it works):
1. The administrator creates the departments, sets each budget, and writes the profile of the department (field of work and tasks, directions, rules).
2. The department manager opens the department and chooses "New project request", then writes a title, a description and an amount (text only, no files).
3. The request is checked automatically. If the amount is higher than the remaining budget, it is rejected at once. Otherwise a language model compares the request with the department profile and approves or rejects it, with a short reason.
4. If rejected, the manager can press "Ask the advisor for a consultation". The digital transformation advisors of the department (a primary and a secondary advisor, so the request is not stuck when one is on leave) see the request with the reason, and either of them can decide.
5. The advisor can approve, ask for clarification, or reject for good. After clarification the manager answers and the request returns to the advisor.
6. A request rejected for good cannot be reopened. The department submits a new request.
Approved amounts are taken from the remaining budget of the department.

Budget and spending:
- The fiscal year is the calendar year (1 January to 31 December). The annual budget of a department repeats every year; the administrator can set a different amount for one year on the department page ("Budget by year").
- A project request has a total amount, a duration in years (1 to 10) and a start year. The amount is paid in equal parts over the fiscal years, and each part is checked against the remaining budget of its year. Example: 5 million over 3 years is about 1.67 million per year.
- Page "Budget and spending" (الميزانية والمصروفات): budget, committed, spent and remaining per department and per year, and spending by month.
- After a request is approved, the department manager (or the administrator) opens the request and uses "Record a payment" for each payment, and marks the project completed or cancelled. Completing or cancelling releases the part of the budget that was not spent.

Periods and reports: the pages "Budget and spending" and "Licenses and keys" show by default two years before and two years after the current year. The lists "From year" and "To year" change the period (up to 2090, at most 31 years at once). Both pages can download CSV reports (budget by department and year, projects with their yearly payments, the list of licenses, the expected license payments) and can be printed or saved as PDF with the browser. Every export is recorded in the audit log.

Identity and sign-in (administration page, Arabic: الهوية وتسجيل الدخول): optional. The administrator can connect the identity provider of the organization (OpenID Connect or SAML) so that people sign in with their organization account. It never creates accounts: the identity must match a user that already exists. If nothing is configured, users simply sign in with their user name and password.

Licenses and keys (page "Licenses and keys", Arabic: التراخيص والمفاتيح): tracks licenses, subscriptions, support contracts, certificates and domains of servers, applications and databases, with the serial key (stored encrypted, shown only to the people who manage it, each viewing recorded), the expiry date, the next payment date and the billing cycle. Notifications are sent to the manager, the advisors and the administrators 60, 30, 14 and 7 days before expiry, on the day and after. A forecast shows the payments expected in each month of a year. The manager of a department handles the licenses of that department; the administrator handles all.

Roles:
- Administrator: creates users (button "New user" in the Users page), manages departments, budgets, policy, identity, backups and sees everything.
- Architect: manages the metamodel and the model, reviews change sets, and is the advisor in consultations.
- Contributor: proposes changes, answers questionnaires and does tasks.
- Department manager: works like a contributor, and files the project requests of the departments he or she is assigned to. Any user can be assigned by the administrator as the manager of a department, and only the assigned manager can file requests for it.
- Viewer: reads only.
- Auditor: reads everything including the audit log, and verifies the audit chain.

Names in the Arabic interface: Home = مركز القيادة, Repository = المستودع, Diagrams = المخططات, Metamodel = النموذج الوصفي, Change sets = مجموعات التغييرات, My approvals = اعتماداتي, Tasks = المهام, Questionnaires = الاستبيانات, Workflows = سير العمل, Governance policy = سياسة الحوكمة, Departments = الإدارات, Project requests = طلبات المشاريع, Audit log = سجل التدقيق, Users = المستخدمون.
Buttons in the Arabic interface: New project request = طلب مشروع جديد, Submit the request = تقديم الطلب, Ask the advisor for a consultation = طلب استشارة من المستشار, Approve = قبول, Ask for clarification = طلب توضيح, Reject = رفض.

Repository quality (page Repository quality, Arabic: جودة المستودع): every active element gets its own score from 0 to 100 and the repository score is the mean of all of them. Five dimensions: attributes filled, connection (at least one relationship), owner, description and freshness (updated in the last 365 days). Bands: critical, poor, fair, good, excellent. Problems an element can have: isolated (no relationship, Arabic: بلا علاقة), no owner, owner not linked to a department, no description, stale, naming rule broken. To fix: open the element in the Repository and edit it. To fix "no relationship" add a relationship in the section of relationships of the element; the metamodel decides which relation types are allowed between two types. Elements that have no reason to exist should be retired. The Repository quality page lists elements with filters, sorting (worst first, best first, most missing attributes, name, newest or oldest added) and a CSV export. The button "AI help" (Arabic: مساعدة الذكاء الاصطناعي) on an element row explains its problems and proposes steps and elements to link it to; nothing is saved until the person acts.

Relationships (page Relationships, Arabic: العلاقات, under Enterprise architecture): all relationships with filters by department, application, component, element, layer, type and relation type; a diagram of relationships per viewpoint; and the list of elements without relationships with who made them, the responsible department and the likely reason.

Smart create (Arabic: الإنشاء الذكي): the user writes a title and a description (up to 1500 characters, or speaks it with the microphone button), chooses the main department, and a language model drafts a proposal: elements, relationships, placement in capabilities and processes, viewpoints, a diagram, impact summary, roadmap items, a governance plan and decisions. The proposal is reviewed item by item (accept, reject, edit) by the person who made it; relationships the metamodel does not allow cannot be accepted. After "Send for approval" a change set reaches the approvers (see "My approvals" = اعتماداتي) and only after approval and application do the elements and the diagram appear in the repository. The author cannot approve their own request.

Current-state inventory (Arabic: حصر الوضع الراهن, under Enterprise architecture; department managers find it among their services): the enterprise architecture office creates a request for one department and one recipient (the manager or a person authorised for the department) with one of three fixed templates: data architecture (data entities and their attributes), beneficiary experience architecture (journey, stage, gap, improvement opportunity) or application architecture (applications and the direction of data or service exchange between them), with a due date. The manager fills in records, saves drafts, and sends them for review; each field shows whether it is critical, required, optional or conditional, and a "?" button explains it. A record can be new, an existing one reused, or an update of an existing one; names that already exist in the repository are refused. The reviewer returns the request with notes, or approves it: then everything is written to the repository in one step, and not before. A request past its due date can still be saved as a draft but cannot be sent until the office extends the date. The statuses are draft, sent, in progress, under review, returned and approved and applied.

Architecture decisions (page Architecture decisions, Arabic: القرارات المعمارية): a decision moves draft, in review, approved, implemented, verified, or rejected and superseded. A draft can be edited or discarded by its author; an approved decision is never edited, a new one replaces it. A completeness check lists what is missing before it can be sent (context, decision, rationale, at least two options, trade-offs, linked elements, review date). The weighted comparison scores options from 1 to 5 against criteria whose weights add up to 100 percent. The button "Ask for suggestions" proposes text, options and linked elements; the person reviews them. An element named by a decision is retired, never deleted.

Workflows (page Workflows, Arabic: سير العمل): the approval workflows are versioned. A workflow can be created, cloned, edited as a draft (states and transitions), checked for soundness, published, and a new version made from a published one. A change set keeps the version it started with. The default workflow is chosen in the governance policy.

Viewpoint catalogue (Arabic: فهرس المناظير): viewpoints classified by origin (TOGAF, NORA, ArchiMate and others), with the element types each one covers. Services catalogue (Arabic: كتالوج الخدمات): the services of the enterprise architecture office, generated from the database.

Other facts: the interface is available in Arabic and English (button at the top). Sign-in supports two-step verification in the page "My security". The audit log is a hash chain with signed checkpoints that reveals any tampering; it is not a blockchain.
`.trim();
