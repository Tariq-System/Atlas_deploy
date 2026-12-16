'use client';
import { useId, useState, type ReactNode } from 'react';
import { Icon } from './ui';

/** A page section that folds away. The heading stays a real heading so screen readers can still jump between sections. */
export function Collapsible({
  id,
  title,
  children,
  defaultOpen = true,
  boxed = false,
}: {
  id: string;
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Draw the section inside a surface box, like the other cards of a page. */
  boxed?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const body = useId();
  return (
    <section className={boxed ? 'section fold bunyan-surface fold-boxed' : 'section fold'} data-open={open} aria-labelledby={id}>
      <h2 id={id} className="fold-head">
        <button type="button" className="fold-btn" aria-expanded={open} aria-controls={body} onClick={() => setOpen((v) => !v)}>
          <span>{title}</span>
          <span className="fold-chev" aria-hidden="true">
            <Icon name="chevron" />
          </span>
        </button>
      </h2>
      <div className="fold-body" id={body} data-open={open}>
        <div className="fold-inner">{children}</div>
      </div>
    </section>
  );
}
