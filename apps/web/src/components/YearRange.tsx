// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useI18n } from '@/i18n';
import { Field } from './ui';
const LAST_YEAR = 2090;
/** Default period: two years before and two years after the current year. */ export const defaultRange = ()=>{
    const now = new Date().getFullYear();
    return {
        from: now - 2,
        to: now + 2
    };
};
/** Two lists, "from year" and "to year". The period can be changed up to 2090 (a report covers at most 31 years). */ export function YearRange(param) {
    let { from, to, onChange } = param;
    const { t } = useI18n();
    const now = new Date().getFullYear();
    const years = Array.from({
        length: LAST_YEAR - (now - 10) + 1
    }, (_, i)=>now - 10 + i);
    const pick = (v, which)=>{
        const y = Number(v);
        if (which === 'from') onChange(y, Math.min(Math.max(to, y), y + 30));
        else onChange(Math.max(Math.min(from, y), y - 30), y);
    };
    return /*#__PURE__*/ _jsxs("div", {
        className: "year-range",
        children: [
            /*#__PURE__*/ _jsx(Field, {
                label: t('range.from'),
                children: (id)=>/*#__PURE__*/ _jsx("select", {
                        id: id,
                        className: "field",
                        value: from,
                        onChange: (e)=>pick(e.target.value, 'from'),
                        children: years.map((y)=>/*#__PURE__*/ _jsx("option", {
                                value: y,
                                children: y
                            }, y))
                    })
            }),
            /*#__PURE__*/ _jsx(Field, {
                label: t('range.to'),
                children: (id)=>/*#__PURE__*/ _jsx("select", {
                        id: id,
                        className: "field",
                        value: to,
                        onChange: (e)=>pick(e.target.value, 'to'),
                        children: years.map((y)=>/*#__PURE__*/ _jsx("option", {
                                value: y,
                                children: y
                            }, y))
                    })
            }),
            /*#__PURE__*/ _jsx("button", {
                type: "button",
                className: "bunyan-btn",
                "data-size": "sm",
                onClick: ()=>onChange(defaultRange().from, defaultRange().to),
                children: t('range.reset')
            }),
            /*#__PURE__*/ _jsx("p", {
                className: "small muted",
                children: t('range.hint')
            })
        ]
    });
}
