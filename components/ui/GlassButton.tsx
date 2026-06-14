import { forwardRef, type ButtonHTMLAttributes } from 'react';

export interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
}

function cn(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

const SIZES: Record<NonNullable<GlassButtonProps['size']>, string> = {
  sm: 'h-9 px-3 text-sm rounded-xl',
  md: 'h-11 px-5 text-sm rounded-2xl',
  lg: 'h-14 px-7 text-base rounded-2xl',
};

export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(
  function GlassButton(
    {
      className,
      variant = 'ghost',
      size = 'md',
      selected = false,
      children,
      ...rest
    },
    ref,
  ) {
    const base =
      'relative inline-flex items-center justify-center gap-1.5 select-none ' +
      'font-medium text-[var(--scene-text)] backdrop-blur-xl backdrop-saturate-150 ' +
      'border border-white/20 shadow-lg transition-all duration-200 ease-out ' +
      'disabled:opacity-50 disabled:cursor-not-allowed ' +
      'hover:border-white/40 hover:bg-white/15 active:scale-[0.97] ' +
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40';

    const variantClass =
      variant === 'primary'
        ? 'bg-white/25 hover:bg-white/35 shadow-xl shadow-black/20'
        : variant === 'danger'
          ? 'bg-rose-500/25 hover:bg-rose-500/40 text-rose-50'
          : 'bg-white/10';

    const selectedClass = selected
      ? 'ring-2 ring-white/60 bg-white/30 border-white/50'
      : '';

    return (
      <button
        ref={ref}
        className={cn(base, SIZES[size], variantClass, selectedClass, className)}
        {...rest}
      >
        <span className="relative z-10">{children}</span>
      </button>
    );
  },
);
