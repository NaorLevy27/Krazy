import type { ButtonHTMLAttributes, ElementType, ReactNode } from 'react';
import { IconStar } from './icons';

/* ---------------- buttons ---------------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { block?: boolean; small?: boolean };

const cls = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');

export function PrimaryButton({ block, small, className, ...rest }: ButtonProps) {
  return <button className={cls('k-btn k-btn--primary', block && 'k-btn--block', small && 'k-btn--sm', className)} {...rest} />;
}

export function SecondaryButton({ block, small, className, ...rest }: ButtonProps) {
  return <button className={cls('k-btn k-btn--secondary', block && 'k-btn--block', small && 'k-btn--sm', className)} {...rest} />;
}

/* ---------------- indicators ---------------- */

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="k-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span className="k-progress__fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Stars earned from solved puzzles. They will unlock album pages later. */
export function CurrencyIndicator({ amount, label = 'כוכבים' }: { amount: number; label?: string }) {
  return (
    <span className="k-currency" aria-label={`${amount} ${label}`}>
      <IconStar size={16} className="k-currency__icon" />
      <span className="k-currency__amount">{amount.toLocaleString('he-IL')}</span>
    </span>
  );
}

/* ---------------- header ---------------- */

export function PlayerHeader({
  name,
  greeting,
  avatar,
  trailing,
}: {
  name: string;
  greeting: string;
  avatar?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <div className="k-player">
      <div className="k-player__who">
        <span className="k-player__avatar" aria-hidden="true">
          {avatar ?? name.slice(0, 1)}
        </span>
        <span className="k-player__text">
          <span className="k-player__greeting">{greeting}</span>
          <span className="k-player__name">{name}</span>
        </span>
      </div>
      {trailing && <div className="k-player__trailing">{trailing}</div>}
    </div>
  );
}

/* ---------------- cards ---------------- */

export function GameCard({ children, tone = 'white', className }: { children: ReactNode; tone?: 'white' | 'beige' | 'blush'; className?: string }) {
  return <div className={cls('k-card', `k-card--${tone}`, className)}>{children}</div>;
}

export function CategoryCard({
  title,
  meta,
  art,
  tone = 'white',
  wide,
  muted,
  onClick,
}: {
  title: string;
  meta: string;
  art: ReactNode;
  tone?: 'white' | 'beige' | 'blush';
  wide?: boolean;
  muted?: boolean;
  onClick?: () => void;
}) {
  return (
    <button className={cls('k-cat', `k-card--${tone}`, wide && 'k-cat--wide', muted && 'is-muted')} onClick={onClick} disabled={muted && !onClick}>
      <span className="k-cat__art">{art}</span>
      <span className="k-cat__text">
        <span className="k-cat__title">{title}</span>
        <span className="k-cat__meta">{meta}</span>
      </span>
    </button>
  );
}

/* ---------------- navigation ---------------- */

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

/** Any NavLink-like component: takes `to`, `end` and a className callback with `isActive`. */
type LinkLike = ElementType;

/** Router-agnostic: the app passes its own NavLink. */
export function BottomNavigation({ items, Link }: { items: NavItem[]; Link: LinkLike }) {
  return (
    <nav className="k-nav" aria-label="ניווט ראשי">
      <div className="k-nav__bar">
        {items.map((item) => (
          <Link key={item.to} to={item.to} end={item.end} className={({ isActive }: { isActive: boolean }) => cls('k-nav__item', isActive && 'is-active')}>
            <span className="k-nav__icon">{item.icon}</span>
            <span className="k-nav__label">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
