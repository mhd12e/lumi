import { LucideIcon } from 'lucide-react';

type Size = 'xs' | 'sm' | 'md' | 'lg';

const sizePx: Record<Size, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
};

interface IconProps {
  icon: LucideIcon;
  size?: Size;
  className?: string;
  label?: string;
}

/**
 * Standard icon wrapper: unified size + stroke-width across the app.
 * Use `label` to make the icon meaningful to screen readers; omit when
 * the icon is purely decorative next to a text label.
 */
export function Icon({ icon: I, size = 'sm', className = '', label }: IconProps) {
  return (
    <I
      size={sizePx[size]}
      strokeWidth={1.75}
      className={className}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
