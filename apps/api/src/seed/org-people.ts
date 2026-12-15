// The people of the demonstration: the managers of the units and the staff of the Enterprise Architecture Office.
// Loaded with the users file when the organization structure is loaded (BUNYAN_ORG_STRUCTURE is not off). A person who is already
// in the users file is left to the file, and a unit whose manager the file names keeps the file's choice.
// Username = the first name in English; when two people share it, "_" and the first letter of the father's name, then two letters,
// then the first letter of the family name too. Name = "English name (الاسم العربي), title": the interface shows one or the other.
// Password = the demonstration password below. WARNING: it is weak; do not expose these accounts on the internet with it.
import type { Role } from '@bunyan/metamodel';

export const DEMO_PASSWORD = '123';

export interface SeedPerson {
  username: string;
  name: string;
  role: Role;
  /** Key of the unit this person manages. */
  manages?: string;
}

export const ORG_PEOPLE: SeedPerson[] = [
  { username: 'faisal_a_s', name: 'Faisal Abdullah Al-Shehri (فيصل عبدالله الشهري), Manager of Cybersecurity Department', role: 'department_manager', manages: 'tvtc-446' },
  { username: 'sultan_f', name: 'Sultan Fahad Al-Qahtani (سلطان فهد القحطاني), Manager of Digital Transformation Department', role: 'department_manager', manages: 'tvtc-424' },
  { username: 'tariq_i', name: 'Tariq Ibrahim Al-Ghamdi (طارق إبراهيم الغامدي), Manager of General Department of Information Technology', role: 'department_manager', manages: 'tvtc-58' },
  { username: 'majed', name: 'Majed Nasser Al-Harbi (ماجد ناصر الحربي), Manager of Infrastructure Department', role: 'department_manager', manages: 'tvtc-x-infra' },
  { username: 'badr', name: 'Badr Hamad Al-Subaie (بدر حمد السبيعي), Manager of Digital Services Department', role: 'department_manager', manages: 'tvtc-x-digital-services' },
  { username: 'turki', name: 'Turki Saleh Al-Zahrani (تركي صالح الزهراني), Manager of Beneficiary Experience Support Department', role: 'department_manager', manages: 'tvtc-x-experience' },
  { username: 'mansour_s', name: 'Mansour Salem Al-Asiri (منصور سالم العسيري), Manager of General Department of Legal Affairs', role: 'department_manager', manages: 'tvtc-12' },
  { username: 'nawaf', name: 'Nawaf Mubarak Al-Rashidi (نواف مبارك الرشيدي), Manager of Investigation Department', role: 'department_manager', manages: 'tvtc-x-investigation' },
  { username: 'raed', name: 'Raed Misfer Al-Sahli (رائد مسفر السهلي), Manager of Cases and Contract Review Department', role: 'department_manager', manages: 'tvtc-x-cases' },
  { username: 'abdulrahman', name: 'Abdulrahman Sulaiman Al-Rajhi (عبدالرحمن سليمان الراجحي), Manager of Data Management Office', role: 'department_manager', manages: 'tvtc-445' },
  { username: 'yousef', name: 'Yousef Ahmad Al-Barrak (يوسف أحمد البراك), Manager of General Department of Private Training', role: 'department_manager', manages: 'tvtc-41' },
  { username: 'omar_k', name: 'Omar Khalid Al-Tayyar (عمر خالد الطيار), Manager of Licensing Department', role: 'department_manager', manages: 'tvtc-x-licensing' },
  { username: 'ali_s', name: 'Ali Sulaiman Al-Oraini (علي سليمان العريني), Manager of Trainees Department', role: 'department_manager', manages: 'tvtc-x-private-trainees' },
  { username: 'hassan_a', name: 'Hassan Abdulrahman Al-Fayez (حسن عبدالرحمن الفايز), Manager of Training Quality Department', role: 'department_manager', manages: 'tvtc-x-training-quality' },
  { username: 'sulaiman', name: 'Sulaiman Fahad Al-Dakheel (سليمان فهد الدخيل), Manager of General Department of Curricula', role: 'department_manager', manages: 'tvtc-19' },
  { username: 'rashed', name: 'Rashed Saleh Al-Muhaimeed (راشد صالح المحيميد), Manager of Training Plans and Packages Department', role: 'department_manager', manages: 'tvtc-x-plans' },
  { username: 'mubarak', name: 'Mubarak Mohammed Al-Shaye (مبارك محمد الشايع), Manager of Studies and Development Department', role: 'department_manager', manages: 'tvtc-x-studies' },
  { username: 'salem_a', name: 'Salem Abdullah Al-Rubaian (سالم عبدالله الربيعان), Manager of Equivalency and Classification Department', role: 'department_manager', manages: 'tvtc-x-equivalency' },
  { username: 'saleh_sa', name: 'Saleh Saud Al-Shammari (صالح سعود الشمري), Head of the Enterprise Architecture Office', role: 'architect', manages: 'tvtc-x-eao' },
  { username: 'salman_n', name: 'Salman Nasser Al-Shubaili (سلمان ناصر الشبيلي), Manager of Change Management Department', role: 'department_manager', manages: 'tvtc-394' },
  { username: 'abdullah_a', name: 'Abdullah Ahmad Al-Sulaiman (عبدالله أحمد السليمان), Manager of General Department of Strategy and Planning', role: 'department_manager', manages: 'tvtc-8' },
  { username: 'mohammed', name: 'Mohammed Saad Al-Aqeel (محمد سعد العقيلي), Manager of Statistics Department', role: 'department_manager', manages: 'tvtc-x-statistics' },
  { username: 'ahmad_a', name: 'Ahmad Abdulrahman Al-Jasser (أحمد عبدالرحمن الجاسر), Manager of Strategy Department', role: 'department_manager', manages: 'tvtc-x-strategy' },
  { username: 'saleh_su', name: 'Saleh Sulaiman Al-Mansour (صالح سليمان المنصور), Manager of Planning Department', role: 'department_manager', manages: 'tvtc-x-planning' },
  { username: 'omar_s', name: 'Omar Saleh Al-Sugair (عمر صالح الصقير), Manager of General Department of Job Coordination', role: 'department_manager', manages: 'tvtc-426' },
  { username: 'ali_a', name: 'Ali Ahmad Al-Abdullatif (علي أحمد العبداللطيف), Manager of Project Management Office', role: 'department_manager', manages: 'tvtc-397' },
  { username: 'talal', name: 'Talal Abdullah Al-Husayen (طلال عبدالله الحصين), Manager of General Department of Trainee Affairs', role: 'department_manager', manages: 'tvtc-30' },
  { username: 'salman_a', name: 'Salman Ahmad Al-Fraih (سلمان أحمد الفريح), Manager of Guidance and Trainee Relations Department', role: 'department_manager', manages: 'tvtc-x-guidance' },
  { username: 'abdulmalik', name: 'Abdulmalik Saad Al-Busaili (عبدالملك سعد البصيلي), Manager of Electronic Services Department', role: 'department_manager', manages: 'tvtc-x-eservices' },
  { username: 'faisal_a_j', name: 'Faisal Abdulrahman Al-Jabr (فيصل عبدالرحمن الجبر), Manager of Admission and Registration Department', role: 'department_manager', manages: 'tvtc-x-admission' },
  { username: 'sultan_s', name: 'Sultan Sulaiman Al-Ohaly (سلطان سليمان العوهلي), Manager of Trainees Fund Department', role: 'department_manager', manages: 'tvtc-x-fund' },
  { username: 'naif', name: 'Naif Fahad Al-Mutrudi (نايف فهد المطرودي), Manager of General Department of Trainer Affairs', role: 'department_manager', manages: 'tvtc-29' },
  { username: 'noura', name: 'Noura Abdullah (نورة عبد الله), Enterprise Architect', role: 'architect' },
  { username: 'salem', name: 'Salem Mohammed (سالم محمد), Enterprise Architect', role: 'architect' },
  { username: 'saleh', name: 'Saleh Ali (صالح علي), Enterprise Architect', role: 'architect' },
  { username: 'mansour', name: 'Mansour Saad (منصور سعد), Enterprise Architect', role: 'architect' },
  { username: 'abdulsalam', name: 'Abdulsalam Khalid (عبد السلام خالد), Enterprise Architect', role: 'architect' },
  { username: 'abdullah', name: 'Abdullah Al-Salem (عبد الله السالم), Enterprise Architect', role: 'architect' },
  { username: 'hassan', name: 'Hassan Mubarak (حسن مبارك), Enterprise Architect', role: 'architect' },
  { username: 'jaber', name: 'Jaber Ahmed (جابر أحمد), Enterprise Architect', role: 'architect' },
  { username: 'humoud', name: 'Humoud Al-Ali (حمود العلي), Enterprise Architect', role: 'architect' },
  { username: 'abdulaziz', name: 'Abdulaziz Fayez (عبد العزيز فايز), Enterprise Architect', role: 'architect' },
  { username: 'jassim', name: 'Jassim Omar (جاسم عمر), Enterprise Architect', role: 'architect' },
  { username: 'saqr', name: 'Saqr Mohammed (صقر محمد), Enterprise Architect', role: 'architect' },
  { username: 'abeer', name: 'Abeer Ali (عبير علي), Enterprise Architect', role: 'architect' },
  // Units whose manager the corporation has not named yet: an account by position, so that each unit has a manager from the first start.
  // Replace it by a person (name, then the same line format as above) when the name is given.
  { username: 'financial', name: 'Manager of General Department of Financial Affairs (مدير الإدارة العامة للشؤون المالية), Manager of General Department of Financial Affairs', role: 'department_manager', manages: 'tvtc-9046' },
  { username: 'human', name: 'Manager of General Department of Human Resources (مدير الإدارة العامة للموارد البشرية), Manager of General Department of Human Resources', role: 'department_manager', manages: 'tvtc-422' },
  { username: 'facilities', name: 'Manager of General Department of Facilities (مدير الإدارة العامة للمرافق), Manager of General Department of Facilities', role: 'department_manager', manages: 'tvtc-338' },
  { username: 'business', name: 'Manager of Business and Community Service Center (مدير مركز الأعمال وخدمة المجتمع), Manager of Business and Community Service Center', role: 'department_manager', manages: 'tvtc-53' },
  { username: 'elearning', name: 'Manager of General Department of e-Learning (مدير الإدارة العامة للتدرب الإلكتروني), Manager of General Department of e-Learning', role: 'department_manager', manages: 'tvtc-23' },
  { username: 'corporate', name: 'Manager of General Department of Corporate Communication (مدير الإدارة العامة للاتصال المؤسسي), Manager of General Department of Corporate Communication', role: 'department_manager', manages: 'tvtc-4' },
];

/** Accounts named after a position ("مدير ...") that the people above, or the removal of their unit, replaced: never created again. */
export const LEGACY_POSITION_ACCOUNTS: string[] = ["intellectual", "governance", "international", "internal", "strategic_t", "strategic_s", "governors", "councils", "executive", "entrepreneurship", "advisors", "trainingpoliciesquality_te", "trainingquality", "trainingpoliciesquality_tr", "planning_t", "performance", "research", "partnerships", "planning_p", "training_te", "traineeactivities", "training_tr", "support_t", "investment", "inventory", "occupational", "procurement", "documents", "support_s", "administrative", "cybersecurity", "digital", "information", "legal", "data", "private", "curricula", "change", "strategy", "job", "project", "traineeaffairs", "trainer"];
