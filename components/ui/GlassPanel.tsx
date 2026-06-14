import { forwardRef, type HTMLAttributes } from 'react';

export interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  /** Optional darker tint for higher-contrast contexts. */
  tone?: 'light' | 'dark';
}

function cn(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export const GlassPanel = forwardRef<HTMLDivElement, GlassPanelProps>(
  function GlassPanel({ className, children, tone = 'light', ...rest }, ref) {
    const bg = tone === 'dark' ? 'bg-slate-900/30' : 'bg-white/10';
    return (
      <div
        ref={ref}
        className={cn(
          'relative overflow-hidden rounded-3xl border border-white/20 shadow-2xl',
          'backdrop-blur-2xl backdrop-saturate-150 [-webkit-backdrop-filter:blur(40px)_saturate(180%)]',
          bg,
          className,
        )}
        {...rest}
      >
        {/* top highlight to fake glass refraction */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-b from-white/40 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-4 top-0 h-8 rounded-b-3xl bg-gradient-to-b from-white/15 to-transparent blur-sm"
        />
        {children}
      </div>
    );
  },
);
