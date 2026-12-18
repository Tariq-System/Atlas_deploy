#!/usr/bin/env node
/**
 * Language quality tests for the bilingual interface (Arabic and English).
 *
 * Fails when:
 *  1. a key exists in one language only, or a value is empty;
 *  2. a text used in the source code is missing from the dictionaries;
 *  3. an Arabic text is incomplete: it has no Arabic letters, or still contains English words;
 *  4. placeholders such as {n} differ between the two languages;
 *  5. an Arabic text does not use the approved NORA term for a glossary term, or uses a forbidden wording;
 *  6. the Arabic names of object types, relationship types, viewpoints and components are incomplete or off-glossary;
 *  7. static accessibility checks fail (page language and direction, images without alt text, fields without labels, icon buttons without names).
 */
import { createRequire } from 'node:module';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const web = path.join(root, 'apps', 'web', 'src');
const en = JSON.parse(fs.readFileSync(path.join(web, 'i18n', 'en.json'), 'utf8'));
const ar = JSON.parse(fs.readFileSync(path.join(web, 'i18n', 'ar.json'), 'utf8'));
const lib = require(path.join(root, 'libs', 'metamodel', 'dist', 'index.js'));

const failures = [];
const fail = (area, msg) => failures.push(`[${area}] ${msg}`);
let checks = 0;
const check = (cond, area, msg) => {
  checks++;
  if (!cond) fail(area, msg);
};

const hasArabic = (s) => /[؀-ۿ]/.test(s);
/** Whole-word match for Arabic text (so that "تدفق العمليات" does not match "تدفق العمل"). */
const containsWord = (text, word) => new RegExp(`(?<![؀-ۿ])${word}(?![؀-ۿ])`).test(text);
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

/** English words that may appear inside Arabic text (standards, formats, product names). */
const ALLOWED_LATIN = new Set(
  ['CSV', 'JSON', 'SVG', 'PNG', 'PDF', 'TOTP', 'OIDC', 'SAML', 'API', 'Bunyan', 'NORA', 'AES', 'SHA', 'Ed25519', 'AES-256', 'SHA-256', 'RLS', 'ArchiMate', 'TOGAF', 'OpenID', 'Connect', 'PostgreSQL', 'URL', 'HTTPS', 'https', 'SSO', 'MFA', 'QR', 'PEM', 'nameID', 'ms', 'GCM', 'ID', 'SQL', 'DB', 'TB', 'LR', 'KB', 'MB', 'XML', 'IdP', 'OAuth', 'ADM', 'Markdown'].map((x) => x.toLowerCase()),
);
const latinWords = (s) =>
  [...s.replace(/\{\w+\}/g, ' ').matchAll(/[A-Za-z][A-Za-z0-9\-]*/g)].map((m) => m[0]).filter((w) => !ALLOWED_LATIN.has(w.toLowerCase()) && !/^\d/.test(w));

// 1. key parity and empty values -------------------------------------------------------------
const enKeys = Object.keys(en);
const arKeys = Object.keys(ar);
for (const k of enKeys) check(k in ar, 'parity', `missing in Arabic: ${k}`);
for (const k of arKeys) check(k in en, 'parity', `missing in English: ${k}`);
for (const k of enKeys) check(String(en[k]).trim().length > 0, 'empty', `empty English text: ${k}`);
for (const k of arKeys) check(String(ar[k]).trim().length > 0, 'empty', `empty Arabic text: ${k}`);

// 2. every key used by the source code exists --------------------------------------------------
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
const files = walk(web);
const used = new Set();
const dynamicPrefixes = new Set();
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/\bt\(\s*'([^']+)'/g)) used.add(m[1]);
  for (const m of s.matchAll(/\bt\(\s*`([^`$]*)\$\{/g)) dynamicPrefixes.add(m[1]);
  for (const m of s.matchAll(/label:\s*'((?:nav|common)\.[^']+)'/g)) used.add(m[1]);
  for (const m of s.matchAll(/translate\(\s*\w+,\s*'([^']+)'/g)) used.add(m[1]);
}
for (const k of used) check(k in en && k in ar, 'keys', `used in code but missing in a dictionary: ${k}`);

// dynamic key families must be complete for the values they can take
const families = {
  'rel.': lib.RELATION_KINDS,
  'role.': lib.ROLES,
  'layer.': [...lib.LAYERS, 'cross'],
  'state.': [...new Set(lib.WORKFLOW_TEMPLATES.flatMap((w) => w.states.map((s) => s.key)))],
  'attrtype.': ['text', 'longtext', 'number', 'date', 'boolean', 'enum'],
  'origin.': ['archimate', 'togaf', 'nora'],
  'source.': ['user', 'import', 'ai', 'questionnaire'],
  'audit.result.': ['success', 'failure', 'denied'],
  'audit.reason.': ['content_modified', 'chain_broken', 'sequence_gap', 'checkpoint_mismatch'],
  'reason.': ['role_not_allowed', 'author_only', 'segregation_of_duties', 'wrong_state', 'comment_required', 'unknown_transition'],
  'qn.status.': ['active', 'closed'],
  'sec.kind.': ['password', 'oidc', 'saml'],
  'sec.scope.': ['read', 'write'],
  'action.': ['create', 'update', 'delete'],
  'backup.step.': ['file_checksum', 'ciphertext_checksum', 'signature', 'decrypt', 'organization_matches', 'table_checksums', 'row_counts', 'audit_chain', 'parse_envelope', 'load_into_scratch_database'],
  'req.status.': ['approved', 'rejected', 'consult', 'clarification', 'final_rejected'],
  'req.decidedBy.': ['budget', 'ai', 'advisor'],
  'req.exec.': ['not_started', 'in_progress', 'completed', 'cancelled'],
  'lic.kind.': ['license', 'subscription', 'support', 'certificate', 'domain'],
  'lic.asset.': ['server', 'application', 'database', 'other'],
  'lic.cycle.': ['one_time', 'monthly', 'quarterly', 'yearly'],
  'lic.status.': ['ok', 'warning', 'critical', 'expired', 'none'],
  'req.event.': ['submitted', 'auto_approved', 'auto_rejected', 'forwarded_to_advisor', 'consult_requested', 'advisor_approve', 'advisor_clarify', 'advisor_reject', 'clarified'],
  'sc.kind.': ['object', 'relationship', 'placement', 'viewpoint', 'component', 'template', 'diagram', 'impact', 'roadmap', 'governance', 'decision'],
  'sc.status.': ['draft', 'submitted', 'applied', 'discarded'],
  'sc.item.': ['pending', 'accepted', 'rejected', 'auto'],
  'sc.ai.': ['ok', 'concern'],
  'sc.field.': ['typeKey', 'name', 'nameAr', 'description', 'relation', 'label', 'title', 'titleAr', 'date', 'summary', 'changeSetTitle', 'workflowKey', 'context', 'decision', 'rationale', 'consequences', 'tradeoffs', 'revisitDate'],
  'sc.issue.': ['duplicate_in_proposal', 'dangling_reference', 'viewpoint_not_covered', 'component_not_covered', 'date_in_past', 'date_before_predecessor', 'chain_cycle'],
  'iso.check.': ['foreign_context_reads_nothing', 'own_context_reads_own_rows', 'cannot_write_rows_of_another_organization', 'cannot_move_rows_to_another_organization', 'audit_log_cannot_be_updated', 'audit_log_cannot_be_deleted', 'audit_log_cannot_be_truncated'],
};
for (const [prefix, values] of Object.entries(families)) for (const v of values) check(`${prefix}${v}` in en && `${prefix}${v}` in ar, 'keys', `dynamic key missing: ${prefix}${v}`);
for (const kind of ['approval_requested', 'change_set_approved', 'change_set_rejected', 'change_set_returned', 'change_set_applied', 'change_set_stage_approved', 'task_assigned', 'questionnaire_assigned', 'questionnaire_answered', 'consult_requested', 'consult_approved', 'consult_returned', 'consult_rejected', 'license_expiring', 'license_expired', 'license_payment_due', 'license_payment_overdue']) {
  for (const part of ['title', 'body']) check(`notif.${kind}.${part}` in en && `notif.${kind}.${part}` in ar, 'keys', `notification text missing: ${kind}.${part}`);
}
// every error code of the API has a message in both languages
const apiFiles = walk(path.join(root, 'apps', 'api', 'src')).filter((f) => !f.includes(`${path.sep}test${path.sep}`));
const codes = new Set(['unknown', 'network_error', 'api_unreachable', 'rate_limited', 'payload_too_large', 'invalid_json', 'internal_error', 'not_found', 'http_error']);
for (const f of apiFiles) {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/\b(?:badRequest|notFound|forbidden|conflict|unauthorized)\(\s*'([a-z_]+)'/g)) codes.add(m[1]);
  for (const m of s.matchAll(/new AppError\(\s*\d+,\s*'([a-z_]+)'/g)) codes.add(m[1]);
}
for (const c of ['role_not_allowed', 'author_only', 'segregation_of_duties', 'wrong_state', 'comment_required', 'unknown_transition', 'relationship_not_allowed', 'relationship_self_relationship', 'relationship_duplicate', 'relationship_unknown_relation', 'relationship_unknown_source_type', 'relationship_unknown_target_type']) codes.add(c);
for (const c of codes) check(`err.${c}` in en && `err.${c}` in ar, 'errors', `error code without message: ${c}`);

// 3. Arabic text is complete ------------------------------------------------------------------
for (const k of arKeys) {
  const v = String(ar[k]);
  check(hasArabic(v) || /^[A-Za-z0-9 \-–./()]+$/.test(v) && latinWords(v).length === 0, 'arabic', `Arabic text has no Arabic letters: ${k} = ${v}`);
  const leftovers = latinWords(v);
  check(leftovers.length === 0, 'arabic', `English words left in the Arabic text ${k}: ${leftovers.join(', ')}`);
  // an Arabic text must not just repeat the English one
  if (hasArabic(String(en[k] ?? '')) === false && String(en[k]) === v && latinWords(v).length) fail('arabic', `Arabic text equals English: ${k}`);
}

// 4. placeholders ------------------------------------------------------------------------------
for (const k of enKeys) if (k in ar) check(placeholders(en[k]) === placeholders(ar[k]), 'placeholders', `placeholders differ in ${k}: en {${placeholders(en[k])}} ar {${placeholders(ar[k])}}`);

// 5. glossary ------------------------------------------------------------------------------------
for (const term of lib.GLOSSARY) {
  const enRe = new RegExp(`\\b${term.en}s?\\b`, 'i');
  for (const k of enKeys) {
    if (!(k in ar)) continue;
    if (enRe.test(en[k])) check(term.forms.some((f) => ar[k].includes(f)), 'glossary', `"${term.en}" in ${k} must use the approved term "${term.ar}" in Arabic, found: ${ar[k]}`);
  }
  for (const k of arKeys) for (const bad of term.forbiddenAr ?? []) check(!containsWord(ar[k], bad), 'glossary', `forbidden wording "${bad}" in ${k} (use "${term.ar}")`);
}

// 6. catalogue names -----------------------------------------------------------------------------
const catalogues = { 'object types': lib.OBJECT_TYPES, 'relationship types': lib.RELATIONSHIP_TYPES, viewpoints: lib.VIEWPOINTS, 'definition components': lib.DEFINITION_COMPONENTS };
for (const [name, list] of Object.entries(catalogues)) {
  for (const item of list) {
    check(hasArabic(item.ar), 'catalogue', `${name}: ${item.key} has no Arabic name`);
    check(latinWords(item.ar).length === 0, 'catalogue', `${name}: ${item.key} Arabic name has English words: ${item.ar}`);
    for (const term of lib.GLOSSARY) for (const bad of term.forbiddenAr ?? []) check(!containsWord(item.ar, bad), 'catalogue', `${name}: ${item.key} uses forbidden wording "${bad}"`);
  }
}
for (const t of lib.OBJECT_TYPES) for (const a of t.attributes) check(hasArabic(a.ar), 'catalogue', `attribute ${t.key}.${a.key} has no Arabic name`);
for (const tpl of lib.EXTENSION_TEMPLATES) {
  check(hasArabic(tpl.ar) && hasArabic(tpl.descriptionAr), 'catalogue', `template ${tpl.key} has no Arabic text`);
  for (const t of tpl.objectTypes) check(hasArabic(t.ar), 'catalogue', `template type ${t.key} has no Arabic name`);
}
for (const w of lib.WORKFLOW_TEMPLATES) {
  check(hasArabic(w.ar) && hasArabic(w.descriptionAr), 'catalogue', `workflow ${w.key} has no Arabic text`);
  for (const s of w.states) check(hasArabic(s.ar), 'catalogue', `workflow ${w.key} state ${s.key} has no Arabic name`);
  for (const t of w.transitions) check(hasArabic(t.ar), 'catalogue', `workflow ${w.key} step ${t.key} has no Arabic name`);
}

// 7. static accessibility checks -----------------------------------------------------------------
const layout = fs.readFileSync(path.join(web, 'app', 'layout.tsx'), 'utf8');
check(/<html lang=\{locale\} dir=\{locale === 'ar' \? 'rtl' : 'ltr'\}/.test(layout), 'a11y', 'root layout must set lang and dir from the saved language');
check(/skip-link/.test(layout), 'a11y', 'root layout must contain a skip link');
for (const f of files) {
  const rel = path.relative(web, f);
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/<img\b[^>]*>/g)) check(/\balt=/.test(m[0]), 'a11y', `${rel}: <img> without alt`);
  for (const m of s.matchAll(/<(?:div|span)\b[^>]*\bonClick=/g)) fail('a11y', `${rel}: click handler on a non-interactive element (use a button)`);
  // raw inputs must have an id (label association), an aria-label, or be wrapped by a label (check-boxes)
  for (const m of s.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
    const attrs = m[2];
    if (/type=["']hidden["']/.test(attrs)) continue;
    const labelled = /\bid=/.test(attrs) || /aria-label/.test(attrs) || /type=["'](checkbox|radio)["']/.test(attrs);
    check(labelled, 'a11y', `${rel}: <${m[1]}> has no id or aria-label (${attrs.trim().slice(0, 60)})`);
  }
  // icon-only buttons need an accessible name
  for (const m of s.matchAll(/<(?:button|Button)\b([^>]*)>\s*<Icon [^>]*\/>\s*<\/(?:button|Button)>/g)) check(/aria-label|title=/.test(m[1]), 'a11y', `${rel}: icon-only button without aria-label`);
}

if (failures.length) {
  console.error(`Language quality: ${failures.length} problem(s) in ${checks} checks`);
  for (const f of failures.slice(0, 200)) console.error(' - ' + f);
  if (failures.length > 200) console.error(` ... and ${failures.length - 200} more`);
  process.exit(1);
}
console.log(`Language quality: OK (${checks} checks, ${enKeys.length} texts in Arabic and English, ${lib.OBJECT_TYPES.length + lib.RELATIONSHIP_TYPES.length + lib.VIEWPOINTS.length + lib.DEFINITION_COMPONENTS.length} catalogue names)`);
