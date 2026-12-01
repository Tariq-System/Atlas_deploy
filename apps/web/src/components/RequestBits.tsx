// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useI18n } from '@/i18n';
import { Badge } from './ui';
const TONE = {
    approved: 'success',
    rejected: 'danger',
    consult: 'accent',
    clarification: 'warning',
    final_rejected: 'danger'
};
export function RequestStatus(param) {
    let { status } = param;
    const { t } = useI18n();
    return /*#__PURE__*/ _jsx(Badge, {
        tone: TONE[status],
        children: t("req.status.".concat(status))
    });
}
/** Why a request was decided the way it was: a code translated here, or the text written by the language model. */ export function ReasonText(param) {
    let { request } = param;
    const { t, fmtNumber } = useI18n();
    if (request.reasonCode === 'over_budget') {
        var _request_reasonParams, _request_reasonParams1, _request_reasonParams2;
        var _request_reasonParams_year, _request_reasonParams_amount, _request_reasonParams_remaining;
        return /*#__PURE__*/ _jsx("p", {
            children: t('req.reason.over_budget', {
                year: (_request_reasonParams_year = (_request_reasonParams = request.reasonParams) === null || _request_reasonParams === void 0 ? void 0 : _request_reasonParams.year) !== null && _request_reasonParams_year !== void 0 ? _request_reasonParams_year : new Date().getFullYear(),
                amount: fmtNumber((_request_reasonParams_amount = (_request_reasonParams1 = request.reasonParams) === null || _request_reasonParams1 === void 0 ? void 0 : _request_reasonParams1.amount) !== null && _request_reasonParams_amount !== void 0 ? _request_reasonParams_amount : request.amount),
                remaining: fmtNumber((_request_reasonParams_remaining = (_request_reasonParams2 = request.reasonParams) === null || _request_reasonParams2 === void 0 ? void 0 : _request_reasonParams2.remaining) !== null && _request_reasonParams_remaining !== void 0 ? _request_reasonParams_remaining : 0)
            })
        });
    }
    if (request.reasonCode === 'ai_unavailable') return /*#__PURE__*/ _jsx("p", {
        children: t('req.reason.ai_unavailable')
    });
    if (request.reasonText) {
        return /*#__PURE__*/ _jsxs(_Fragment, {
            children: [
                /*#__PURE__*/ _jsx("p", {
                    className: "small muted",
                    children: t('req.aiReason')
                }),
                /*#__PURE__*/ _jsx("p", {
                    style: {
                        whiteSpace: 'pre-wrap'
                    },
                    children: request.reasonText
                })
            ]
        });
    }
    return null;
}
