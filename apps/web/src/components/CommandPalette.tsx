// @ts-nocheck
'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './ui';

const norm = (s) => s.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

/** Quick jump to any page: Ctrl+K (or Cmd+K), type, arrows, Enter. */
export function CommandPalette({ entries, t }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const input = useRef(null);
  const opener = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (open) { opener.current = document.activeElement; setQ(''); setIdx(0); setTimeout(() => input.current?.focus(), 0); }
    else opener.current?.focus?.();
  }, [open]);

  const list = useMemo(() => {
    const n = norm(q.trim());
    const all = entries.map((e) => ({ ...e, text: t(e.label), group: t(e.section) }));
    return n ? all.filter((e) => norm(e.text).includes(n) || norm(e.group).includes(n)) : all;
  }, [q, entries, t]);
  useEffect(() => setIdx(0), [q]);

  function go(e) { setOpen(false); router.push(e.href); }
  function onKeyDown(e) {
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && list[idx]) { e.preventDefault(); go(list[idx]); }
    else if (e.key === 'Tab') { e.preventDefault(); }
  }
  useEffect(() => { document.getElementById('cmd-opt-' + idx)?.scrollIntoView({ block: 'nearest' }); }, [idx]);

  return (
    <>
      <button type="button" className="cmd-trigger" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="search" />
        <span className="cmd-label">{t('nav.search')}</span>
        <kbd className="hide-narrow" dir="ltr" aria-hidden="true">Ctrl K</kbd>
      </button>
      {open ? (
        <div className="cmd-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="cmd-box" role="dialog" aria-modal="true" aria-label={t('nav.search')} onKeyDown={onKeyDown}>
            <div className="cmd-input">
              <Icon name="search" />
              <input
                id="cmd-input"
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('nav.searchPlaceholder')}
                role="combobox"
                aria-expanded="true"
                aria-controls="cmd-list"
                aria-activedescendant={list[idx] ? 'cmd-opt-' + idx : undefined}
                aria-label={t('nav.search')}
              />
            </div>
            <ul id="cmd-list" className="cmd-list" role="listbox">
              {list.length === 0 ? <li className="cmd-empty" role="presentation">{t('nav.noResults')}</li> : null}
              {list.map((e, i) => (
                <li
                  key={e.href}
                  id={'cmd-opt-' + i}
                  role="option"
                  aria-selected={i === idx}
                  className="cmd-item"
                  data-active={i === idx}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => go(e)}
                >
                  <Icon name={e.icon} />
                  <span className="cmd-item-text">{e.text}</span>
                  <span className="cmd-item-group">{e.group}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
