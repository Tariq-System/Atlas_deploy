// @ts-nocheck
'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import Link from 'next/link';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';
import { Badge } from './ui';
const STATE_TONE = {
    draft: undefined,
    in_review: 'accent',
    review_1: 'accent',
    review_2: 'accent',
    impact_assessment: 'accent',
    approved: 'warning',
    applied: 'success',
    rejected: 'danger',
    withdrawn: undefined
};
export function StateBadge(param) {
    let { state } = param;
    const { t } = useI18n();
    return /*#__PURE__*/ _jsx(Badge, {
        tone: STATE_TONE[state],
        children: t("state.".concat(state))
    });
}
export function TypeBadge(param) {
    let { type } = param;
    const { typeName, typeLayer } = useCatalog();
    return /*#__PURE__*/ _jsx(Badge, {
        layer: typeLayer(type),
        children: typeName(type)
    });
}
export function LayerBadge(param) {
    let { layer } = param;
    const { t } = useI18n();
    return /*#__PURE__*/ _jsx(Badge, {
        layer: layer,
        children: t("layer.".concat(layer))
    });
}
export function RoleBadge(param) {
    let { role } = param;
    const { t } = useI18n();
    return /*#__PURE__*/ _jsx(Badge, {
        tone: "accent",
        children: t("role.".concat(role))
    });
}
export function SourceBadge(param) {
    let { source } = param;
    const { t } = useI18n();
    return /*#__PURE__*/ _jsx(Badge, {
        tone: source === 'ai' ? 'ai' : source === 'questionnaire' ? 'brand' : undefined,
        children: t("source.".concat(source))
    });
}
export function ObjectLink(param) {
    let { id, name, nameAr } = param;
    const { loc } = useI18n();
    return /*#__PURE__*/ _jsx(Link, {
        href: "/repository/".concat(id),
        children: loc(name, nameAr)
    });
}
export function RelationLabel(param) {
    let { relation } = param;
    const { t } = useI18n();
    return /*#__PURE__*/ _jsx("span", {
        children: t("rel.".concat(relation))
    });
}
/** Name of a person from the users file, for display. */ export function Person(param) {
    let { name } = param;
    const { locale } = useI18n();
    if (!name) return /*#__PURE__*/ _jsx("span", {
        className: "muted",
        children: "—"
    });
    const comma = name.indexOf(',');
    const person = comma >= 0 ? name.slice(0, comma) : name;
    const m = person.match(/^(.*?)\s*\(([^)]*[\u0600-\u06FF][^)]*)\)\s*$/);
    const shown = m ? locale === 'ar' ? m[2] : m[1] : person;
    return /*#__PURE__*/ _jsx("span", {
        children: shown.trim()
    });
}
