// @ts-nocheck
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './ui';

const KEY = 'bunyan_nav_closed';

/** Collapsible navigation sections. The state is remembered in this browser; the section of the current page always opens. */
export function NavTree({ sections, active, approvals, pathname, rail, t, onCollapseAll }) {
  const [closed, setClosed] = useState([]);
  useEffect(() => {
    try { setClosed(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    const here = sections.find((s) => s.items.some(active));
    if (here) setClosed((c) => (c.includes(here.label) ? c.filter((x) => x !== here.label) : c));
  }, [pathname]);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(closed)); } catch { /* ignore */ }
  }, [closed]);
  useEffect(() => {
    onCollapseAll?.({
      allClosed: sections.every((s) => closed.includes(s.label)),
      toggle: () => setClosed((c) => (sections.every((s) => c.includes(s.label)) ? [] : sections.map((s) => s.label))),
    });
  }, [closed, sections.length]);

  return sections.map((section) => {
    const open = rail || !closed.includes(section.label);
    const hasBadge = section.items.some((i) => i.badge === 'approvals') && approvals > 0;
    const id = 'nav-' + section.label.replace(/\W+/g, '-');
    return (
      <div className="nav-group" key={section.label} data-open={open}>
        <button
          type="button"
          className="nav-section nav-section-btn"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setClosed((c) => (c.includes(section.label) ? c.filter((x) => x !== section.label) : [...c, section.label]))}
        >
          <span className="nav-section-title">{t(section.label)}</span>
          {!open && hasBadge ? <span className="bunyan-nav-count" aria-label={String(approvals)}>{approvals}</span> : null}
          <span className="nav-chevron"><Icon name="chevron" /></span>
        </button>
        <div className="nav-items" id={id} data-open={open}>
          <div className="nav-items-inner">
            {section.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="bunyan-nav"
                title={rail ? t(item.label) : undefined}
                aria-current={active(item) ? 'page' : undefined}
              >
                <span className="bunyan-nav-label">
                  <Icon name={item.icon} />
                  <span>{t(item.label)}</span>
                </span>
                {item.badge === 'approvals' && approvals > 0 ? <span className="bunyan-nav-count">{approvals}</span> : null}
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  });
}
